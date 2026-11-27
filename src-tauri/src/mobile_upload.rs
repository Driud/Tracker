use crate::error::AppError;
use crate::models::{AttachmentInfo, MobileUploadSession};
use crate::repo;
use crate::state::AppPaths;
use qrcode::render::svg;
use qrcode::QrCode;
use rusqlite::Connection;
use serde::Serialize;
use std::io::Read;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};
use tiny_http::{Header, Method, Response, Server, StatusCode};
use uuid::Uuid;

const MAX_MOBILE_IMAGE_BYTES: usize = 20 * 1024 * 1024;
const IDLE_TIMEOUT: Duration = Duration::from_secs(600);

pub struct MobileUploadHandle {
    pub stop: Arc<AtomicBool>,
    pub server: Arc<Server>,
    pub token: String,
}

impl MobileUploadHandle {
    pub fn shutdown(&self) {
        self.stop.store(true, Ordering::SeqCst);
        self.server.unblock();
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct MobilePhotoUploadedEvent {
    pub attachment: AttachmentInfo,
    pub error_entry_id: Option<String>,
    pub assessment_id: Option<String>,
}

fn mobile_page_html(token: &str) -> String {
    format!(
        r#"<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1" />
<title>Tracker Photo Upload</title>
<style>
  * {{ box-sizing: border-box; }}
  body {{
    margin: 0; padding: 24px; min-height: 100vh;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
    background: #fff; color: #111;
    display: flex; flex-direction: column; justify-content: center; align-items: center;
  }}
  .card {{
    width: 100%; max-width: 380px; border: 1px solid rgba(0,0,0,0.14);
    border-radius: 10px; padding: 24px; text-align: center;
  }}
  h1 {{ font-size: 20px; margin: 0 0 6px; font-weight: 700; }}
  p {{ font-size: 14px; color: #666; margin: 0 0 20px; line-height: 1.4; }}
  label.btn {{
    display: block; width: 100%; padding: 14px 16px;
    background: #111; color: #fff; border-radius: 7px;
    font-size: 15px; font-weight: 600; cursor: pointer;
  }}
  input[type=file] {{ display: none; }}
  #status {{ margin-top: 16px; font-size: 13.5px; color: #333; min-height: 20px; }}
</style>
</head>
<body>
  <div class="card">
    <h1>Tracker</h1>
    <p>Take or pick photos to insert directly into your error card.</p>
    <label class="btn">
      Take Photo / Choose Image
      <input id="picker" type="file" accept="image/*" capture="environment" multiple />
    </label>
    <div id="status"></div>
  </div>
<script>
const picker = document.getElementById('picker');
const statusEl = document.getElementById('status');
picker.addEventListener('change', async () => {{
  const files = Array.from(picker.files || []);
  if (!files.length) return;
  let ok = 0;
  for (let i = 0; i < files.length; i++) {{
    statusEl.textContent = `Uploading ${{i + 1}} of ${{files.length}}…`;
    const buf = await files[i].arrayBuffer();
    const res = await fetch('/u/{token}/upload', {{
      method: 'POST',
      headers: {{ 'Content-Type': files[i].type || 'application/octet-stream' }},
      body: buf
    }});
    if (res.ok) ok++;
  }}
  statusEl.textContent = ok === files.length
    ? `Sent ${{ok}} photo${{ok === 1 ? '' : 's'}} to Tracker.`
    : `Sent ${{ok}} of ${{files.length}} photos.`;
  picker.value = '';
}});
</script>
</body>
</html>"#
    )
}

pub fn render_qr_svg(url: &str) -> Result<String, AppError> {
    let code = QrCode::new(url.as_bytes()).map_err(|e| AppError::Image(e.to_string()))?;
    let image = code
        .render()
        .min_dimensions(200, 200)
        .dark_color(svg::Color("#111111"))
        .light_color(svg::Color("#ffffff"))
        .build();
    Ok(image)
}

pub fn handle_http_request(
    mut req: tiny_http::Request,
    token: &str,
    paths: &AppPaths,
    error_entry_id: Option<&str>,
    assessment_id: Option<&str>,
    on_uploaded: &dyn Fn(AttachmentInfo),
) {
    let url = req.url().to_string();
    let expected_page = format!("/u/{token}");
    let expected_upload = format!("/u/{token}/upload");

    if *req.method() == Method::Get && url == expected_page {
        let html = mobile_page_html(token);
        let mut resp = Response::from_string(html);
        if let Ok(h) = Header::from_bytes(&b"Content-Type"[..], &b"text/html; charset=utf-8"[..]) {
            resp.add_header(h);
        }
        let _ = req.respond(resp);
        return;
    }

    if *req.method() == Method::Post && url == expected_upload {
        let mime = req
            .headers()
            .iter()
            .find(|h| h.field.equiv("Content-Type"))
            .map(|h| h.value.as_str().to_string());

        let mut buf = Vec::new();
        let mut limited = req.as_reader().take((MAX_MOBILE_IMAGE_BYTES + 1) as u64);
        if limited.read_to_end(&mut buf).is_err() || buf.is_empty() {
            let _ = req.respond(Response::empty(StatusCode(400)));
            return;
        }
        if buf.len() > MAX_MOBILE_IMAGE_BYTES {
            let _ = req.respond(Response::empty(StatusCode(413)));
            return;
        }

        let result = (|| -> Result<AttachmentInfo, AppError> {
            let conn = Connection::open(&paths.db_path)?;
            crate::db::configure_connection(&conn)?;
            repo::attachments::import_bytes(
                &conn,
                &paths.attachments_dir,
                &buf,
                mime.as_deref(),
                error_entry_id,
                assessment_id,
            )
        })();

        match result {
            Ok(att) => {
                on_uploaded(att);
                let mut resp = Response::from_string(r#"{"ok":true}"#);
                if let Ok(h) = Header::from_bytes(&b"Content-Type"[..], &b"application/json"[..]) {
                    resp.add_header(h);
                }
                let _ = req.respond(resp);
            }
            Err(_) => {
                let _ = req.respond(Response::empty(StatusCode(422)));
            }
        }
        return;
    }

    let _ = req.respond(Response::empty(StatusCode(404)));
}

pub fn start_session(
    app: AppHandle,
    slot: &Mutex<Option<MobileUploadHandle>>,
    paths: AppPaths,
    error_entry_id: Option<String>,
    assessment_id: Option<String>,
) -> Result<MobileUploadSession, AppError> {
    if let Ok(mut guard) = slot.lock() {
        if let Some(prev) = guard.take() {
            prev.shutdown();
        }
    }

    let ip = local_ip_address::local_ip()
        .map(|a| a.to_string())
        .unwrap_or_else(|_| "127.0.0.1".to_string());
    let server = Server::http("0.0.0.0:0")
        .map_err(|e| AppError::Io(std::io::Error::other(e.to_string())))?;
    let port = server
        .server_addr()
        .to_ip()
        .map(|a| a.port())
        .ok_or_else(|| AppError::Io(std::io::Error::other("Missing bound port")))?;

    let token = Uuid::new_v4().simple().to_string();
    let url = format!("http://{ip}:{port}/u/{token}");
    let qr_svg = render_qr_svg(&url)?;

    let server = Arc::new(server);
    let stop = Arc::new(AtomicBool::new(false));
    let handle = MobileUploadHandle {
        stop: Arc::clone(&stop),
        server: Arc::clone(&server),
        token: token.clone(),
    };

    if let Ok(mut guard) = slot.lock() {
        *guard = Some(handle);
    }

    let srv_thread = Arc::clone(&server);
    let stop_thread = Arc::clone(&stop);
    let tok_thread = token.clone();
    std::thread::spawn(move || {
        let mut last_activity = Instant::now();
        while !stop_thread.load(Ordering::SeqCst) {
            if last_activity.elapsed() > IDLE_TIMEOUT {
                break;
            }
            match srv_thread.recv_timeout(Duration::from_secs(1)) {
                Ok(Some(req)) => {
                    last_activity = Instant::now();
                    handle_http_request(
                        req,
                        &tok_thread,
                        &paths,
                        error_entry_id.as_deref(),
                        assessment_id.as_deref(),
                        &|att| {
                            let _ = app.emit(
                                "mobile-photo-uploaded",
                                MobilePhotoUploadedEvent {
                                    attachment: att,
                                    error_entry_id: error_entry_id.clone(),
                                    assessment_id: assessment_id.clone(),
                                },
                            );
                        },
                    );
                }
                Ok(None) => continue,
                Err(_) => break,
            }
        }
    });

    Ok(MobileUploadSession { url, qr_svg, token })
}

pub fn stop_session(slot: &Mutex<Option<MobileUploadHandle>>) {
    if let Ok(mut guard) = slot.lock() {
        if let Some(prev) = guard.take() {
            prev.shutdown();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn qr_svg_renders_monochrome() {
        let svg = render_qr_svg("http://192.168.1.5:51234/u/abc123").unwrap();
        assert!(svg.contains("<svg"));
        assert!(svg.contains("#111111"));
    }
}
