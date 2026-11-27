import { test, expect } from '@playwright/test';

test('onboarding -> create 2-paper subject -> log exam -> add error card -> overview', async ({
  page,
}) => {
  await page.addInitScript(() => {
    type Obj = Record<string, unknown>;
    const subjects: Obj[] = [];
    const components: Obj[] = [];
    const calibrations: Obj[] = [];
    const companies: Obj[] = [
      { id: 'c-neap', name: 'NEAP', color: 'gray', created_at: 1, updated_at: 1, deleted_at: null },
      { id: 'c-vcaa', name: 'VCAA', color: 'gray', created_at: 1, updated_at: 1, deleted_at: null },
      { id: 'c-gwsc', name: 'GWSC', color: 'gray', created_at: 1, updated_at: 1, deleted_at: null },
      { id: 'c-jmss', name: 'JMSS', color: 'gray', created_at: 1, updated_at: 1, deleted_at: null },
      { id: 'c-contour', name: 'Contour', color: 'gray', created_at: 1, updated_at: 1, deleted_at: null },
    ];
    const assessments: Obj[] = [];
    const parts: Obj[] = [];
    const errors: Obj[] = [];
    const tasks: Obj[] = [];
    const subtasks: Obj[] = [];
    const taskAttachments: Obj[] = [];
    const settings: Obj[] = [];
    let seq = 1;
    const nextId = (prefix: string) => `${prefix}-${seq++}`;

    const buildTaskDetail = (id: string) => ({
      task: tasks.find((x) => x.id === id),
      subtasks: subtasks.filter((s) => s.task_id === id && !s.deleted_at),
      attachments: taskAttachments.filter((a) => a.task_id === id && !a.deleted_at),
    });

    const buildDetail = (id: string) => {
      const a = assessments.find((x) => x.id === id);
      return {
        assessment: a,
        parts: parts.filter((p) => p.assessment_id === id && !p.deleted_at),
        errors: errors.filter((e) => e.assessment_id === id && !e.deleted_at),
      };
    };

    const buildRows = (filter: Obj = {}) => {
      return assessments
        .filter((a) => !a.deleted_at && (!filter.subject_id || a.subject_id === filter.subject_id))
        .map((a) => {
          const s = subjects.find((x) => x.id === a.subject_id);
          const c = companies.find((x) => x.id === a.company_id);
          const pList = parts.filter((p) => p.assessment_id === a.id && !p.deleted_at);
          const eList = errors.filter((e) => e.assessment_id === a.id && !e.deleted_at);
          const scored = pList.filter((p) => p.marks !== null);
          const tm = scored.length
            ? scored.reduce((acc, p) => acc + Number(p.marks ?? 0), 0)
            : null;
          const tmax = (scored.length ? scored : pList).reduce(
            (acc, p) => acc + Number(p.max_marks ?? 0),
            0,
          );
          return {
            assessment: a,
            subject_name: (s?.name as string) ?? '',
            subject_short_name: (s?.short_name as string | null) ?? null,
            subject_icon: (s?.icon as string | null) ?? null,
            subject_color: (s?.color as string) ?? 'gray',
            company_name: (c?.name as string | null) ?? null,
            company_color: (c?.color as string | null) ?? null,
            parts: pList,
            total_marks: tm,
            total_max_marks: tmax,
            total_pct: tm !== null && tmax > 0 ? (tm / tmax) * 100 : null,
            effective_date: (a.date_sat as string | null) ?? (a.planned_date as string | null) ?? null,
            errors_open: eList.filter((e) => e.status !== 'resolved').length,
            errors_total: eList.length,
            marks_lost_logged: eList.reduce((acc, e) => acc + Number(e.marks_lost ?? 0), 0),
          };
        });
    };

    (window as unknown as { __TAURI_INTERNALS__: Obj }).__TAURI_INTERNALS__ = {
      invoke: async (cmd: string, args: Obj = {}) => {
        const res = (() => {
          const now = Date.now();
          switch (cmd) {
          case 'settings_get_all':
            return settings;
          case 'setting_set':
            settings.push({ key: args.key, value: args.value, updated_at: now });
            return null;
          case 'app_paths_get':
            return {
              app_data_dir: 'mock://data',
              db_path: 'mock://data/tracker.db',
              attachments_dir: 'mock://data/attachments',
              backups_dir: 'mock://data/backups',
            };
          case 'company_upsert': {
            const inp = args.input as Obj;
            const c: Obj = {
              id: (inp.id as string | null) ?? nextId('comp'),
              name: inp.name,
              color: inp.color ?? 'gray',
              created_at: now,
              updated_at: now,
              deleted_at: null,
            };
            companies.push(c);
            return c;
          }
          case 'companies_list':
            return companies;
          case 'subjects_list':
            return subjects
              .filter((s) => !s.deleted_at && (args.includeArchived || !s.archived))
              .map((s) => {
                const comps = components.filter((c) => c.subject_id === s.id && !c.deleted_at);
                return {
                  subject: s,
                  paper_count: comps.filter((c) => c.kind === 'exam').length,
                  total_weight_pct: comps.reduce((acc, c) => acc + Number(c.weight_pct ?? 0), 0),
                  assessment_count: assessments.filter(
                    (a) => a.subject_id === s.id && !a.deleted_at,
                  ).length,
                };
              });
          case 'subject_create': {
            const inp = args.input as Obj;
            const s: Obj = {
              id: nextId('sub'),
              name: inp.name,
              short_name: inp.short_name ?? null,
              icon: inp.icon ?? null,
              color: inp.color ?? 'gray',
              units: inp.units ?? null,
              academic_year: inp.academic_year ?? 2026,
              exam_date: inp.exam_date ?? null,
              target_study_score: inp.target_study_score ?? null,
              ss_recency_mode: inp.ss_recency_mode ?? 'last_n',
              ss_recency_value: inp.ss_recency_value ?? 5,
              sort_order: subjects.length,
              archived: false,
              created_at: now,
              updated_at: now,
              deleted_at: null,
            };
            subjects.push(s);
            const rawComps = (inp.components as Obj[]) ?? [];
            const createdComps = rawComps.map((c, idx) => {
              const comp: Obj = {
                id: nextId('comp'),
                subject_id: s.id,
                kind: c.kind,
                name: c.name,
                max_marks: c.max_marks ?? null,
                weight_pct: c.weight_pct,
                duration_min: c.duration_min ?? null,
                reading_min: c.reading_min ?? null,
                exam_date: c.exam_date ?? null,
                override_pct: c.override_pct ?? null,
                sort_order: idx,
                created_at: now,
                updated_at: now,
                deleted_at: null,
              };
              components.push(comp);
              return comp;
            });
            return { subject: s, components: createdComps, calibration_points: [] };
          }
            case 'subject_get': {
              const s = subjects.find((x) => x.id === args.id);
              return {
                subject: s,
                components: components.filter((c) => c.subject_id === args.id && !c.deleted_at),
                calibration_points: calibrations.filter((p) => p.subject_id === args.id),
              };
            }
            case 'assessments_list':
              return buildRows((args.filter as Obj) ?? {});
            case 'assessment_create': {
              const inp = args.input as Obj;
              const a: Obj = {
                id: nextId('ass'),
                subject_id: inp.subject_id,
                type: inp.assessment_type,
                assessment_type: inp.assessment_type,
                title: inp.title,
                company_id: inp.company_id ?? null,
                paper_year: inp.paper_year ?? null,
                status: inp.status ?? 'completed',
                planned_date: inp.planned_date ?? null,
                date_sat: inp.date_sat ?? null,
                conditions: inp.conditions ?? null,
                notes_json: null,
                notes_text: null,
                created_at: now,
                updated_at: now,
                deleted_at: null,
              };
              assessments.push(a);
              const examComps = components.filter(
                (c) => c.subject_id === inp.subject_id && c.kind === 'exam' && !c.deleted_at,
              );
              examComps.forEach((c, idx) => {
                parts.push({
                  id: nextId('part'),
                  assessment_id: a.id,
                  component_id: c.id,
                  label: c.name,
                  marks: null,
                  max_marks: c.max_marks ?? 100,
                  date_sat: inp.date_sat ?? null,
                  time_taken_min: null,
                  sort_order: idx,
                  created_at: now,
                  updated_at: now,
                  deleted_at: null,
                });
              });
              return buildDetail(a.id as string);
            }
            case 'assessment_get':
              return buildDetail(args.id as string);
            case 'part_upsert': {
              const inp = args.input as Obj;
              const p = parts.find((x) => x.id === inp.id);
              if (p) {
                Object.assign(p, inp, { updated_at: now });
                return p;
              }
              const created: Obj = {
                ...inp,
                id: nextId('part'),
                sort_order: parts.length,
                created_at: now,
                updated_at: now,
                deleted_at: null,
              };
              parts.push(created);
              return created;
            }
            case 'errors_list': {
              const filter = (args.filter as Obj) ?? {};
              return errors
                .filter(
                  (e) =>
                    !e.deleted_at &&
                    (!filter.subject_id ||
                      assessments.find((a) => a.id === e.assessment_id)?.subject_id ===
                      filter.subject_id),
              )
              .map((e) => {
                const a = assessments.find((x) => x.id === e.assessment_id);
                const s = subjects.find((x) => x.id === a?.subject_id);
                return {
                  error: e,
                  subject_id: (s?.id as string) ?? '',
                  subject_name: (s?.name as string) ?? '',
                  subject_icon: (s?.icon as string | null) ?? null,
                  subject_color: (s?.color as string) ?? 'gray',
                  assessment_title: (a?.title as string) ?? '',
                  part_label: null,
                };
              });
          }
          case 'error_create': {
            const inp = args.input as Obj;
            const err: Obj = {
              id: nextId('err'),
              assessment_id: inp.assessment_id,
              part_id: inp.part_id ?? null,
              question_ref: inp.question_ref ?? '',
              marks_lost: inp.marks_lost ?? null,
              content_json: inp.content_json ?? null,
              content_text: inp.content_text ?? null,
              status: inp.status ?? 'open',
              review_box: 0,
              next_review_on: '2026-11-26',
              last_reviewed_at: null,
              review_count: 0,
              sort_order: errors.length,
              created_at: now,
              updated_at: now,
              deleted_at: null,
            };
            errors.push(err);
            return err;
          }
          case 'error_update': {
            const e = errors.find((x) => x.id === args.id);
            if (e) Object.assign(e, args.patch as Obj, { updated_at: now });
            return e;
          }
          case 'tasks_list': {
            const f = (args.filter as Obj) ?? {};
            const q = typeof f.query === 'string' ? f.query.toLowerCase() : '';
            return tasks
              .filter(
                (t) =>
                  !t.deleted_at &&
                  (!f.subject_id || t.subject_id === f.subject_id) &&
                  (!f.urgency || t.urgency === f.urgency) &&
                  (!f.status || t.status === f.status) &&
                  (!q || String(t.title ?? '').toLowerCase().includes(q)),
              )
              .map((t) => {
                const sub = subjects.find((x) => x.id === t.subject_id);
                const sts = subtasks.filter((s) => s.task_id === t.id && !s.deleted_at);
                const atts = taskAttachments.filter((a) => a.task_id === t.id && !a.deleted_at);
                return {
                  task: t,
                  subject_name: (sub?.name as string | null) ?? null,
                  subject_icon: (sub?.icon as string | null) ?? null,
                  subtasks_done: sts.filter((s) => s.completed).length,
                  subtasks_total: sts.length,
                  attachments_count: atts.length,
                };
              });
          }
          case 'task_get':
            return buildTaskDetail(args.id as string);
          case 'task_create': {
            const inp = args.input as Obj;
            const t: Obj = {
              id: nextId('task'),
              title: inp.title,
              subject_id: inp.subject_id ?? null,
              status: 'todo',
              due_date: inp.due_date ?? null,
              notes: '',
              urgency: inp.urgency ?? null,
              urgency_color: inp.urgency_color ?? null,
              sort_order: tasks.length,
              created_at: now,
              updated_at: now,
              deleted_at: null,
            };
            tasks.push(t);
            return buildTaskDetail(t.id as string);
          }
          case 'task_update': {
            const t = tasks.find((x) => x.id === args.id);
            if (t) {
              const p = args.patch as Obj;
              Object.assign(
                t,
                {
                  ...p,
                  subject_id: p.subject_id === '' ? null : (p.subject_id ?? t.subject_id),
                  due_date: p.due_date === '' ? null : (p.due_date ?? t.due_date),
                  urgency: p.urgency === '' ? null : (p.urgency ?? t.urgency),
                  urgency_color: p.urgency_color === '' ? null : (p.urgency_color ?? t.urgency_color),
                },
                { updated_at: now },
              );
            }
            return buildTaskDetail(args.id as string);
          }
          case 'task_delete': {
            const t = tasks.find((x) => x.id === args.id);
            if (t) t.deleted_at = now;
            return null;
          }
          case 'task_restore': {
            const t = tasks.find((x) => x.id === args.id);
            if (t) t.deleted_at = null;
            return buildTaskDetail(args.id as string);
          }
          case 'subtask_create': {
            const st: Obj = {
              id: nextId('st'),
              task_id: args.taskId,
              title: args.title,
              completed: false,
              sort_order: subtasks.length,
              created_at: now,
              updated_at: now,
              deleted_at: null,
            };
            subtasks.push(st);
            return st;
          }
          case 'subtask_update': {
            const st = subtasks.find((x) => x.id === args.id);
            if (st) Object.assign(st, args.patch as Obj, { updated_at: now });
            return st;
          }
          case 'subtask_delete': {
            const st = subtasks.find((x) => x.id === args.id);
            if (st) st.deleted_at = now;
            return null;
          }
          case 'task_attachment_add_url': {
            const url = String(args.url ?? '');
            const att: Obj = {
              id: nextId('att'),
              task_id: args.taskId,
              kind: 'url',
              name: (args.name as string | null) ?? url,
              url,
              sha256: null,
              ext: null,
              mime: null,
              bytes: null,
              created_at: now,
              updated_at: now,
              deleted_at: null,
            };
            taskAttachments.push(att);
            return att;
          }
          case 'task_attachment_add_file_bytes': {
            const att: Obj = {
              id: nextId('att'),
              task_id: args.taskId,
              kind: 'file',
              name: args.name,
              url: null,
              sha256: 'deadbeef',
              ext: 'pdf',
              mime: args.mime ?? null,
              bytes: Array.isArray(args.bytes) ? args.bytes.length : 0,
              created_at: now,
              updated_at: now,
              deleted_at: null,
            };
            taskAttachments.push(att);
            return att;
          }
          case 'task_attachment_delete': {
            const a = taskAttachments.find((x) => x.id === args.id);
            if (a) a.deleted_at = now;
            return null;
          }
          case 'task_attachment_open':
            return null;
          case 'mobile_upload_start':
            return {
              url: 'http://192.168.1.42:54321/u/mocktoken',
              qr_svg:
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#000000"/></svg>',
              token: 'mocktoken',
            };
          case 'mobile_upload_stop':
            return null;
          case 'trash_list':
            return { subjects: [], assessments: [], errors: [], tasks: [] };
          case 'backups_list':
            return [];
          default:
            return null;
        }
        })();
        return structuredClone(res);
      },
      convertFileSrc: (path: string) => path,
    };
  });

  await page.goto('/');

  // Fresh install opens Onboarding VCE subject picker
  await expect(page.getByRole('heading', { name: 'Pick your subjects' })).toBeVisible();

  // Add Specialist Mathematics (40 + 80) in one click
  await page.getByPlaceholder('Search VCE subjects…').fill('Specialist');
  await page.getByRole('button', { name: 'Add', exact: true }).first().click();
  await expect(page.getByRole('button', { name: /Done — start tracking/i })).toBeVisible();

  await page.getByRole('button', { name: /Done — start tracking/i }).click();
  await expect(page.getByText('Specialist Mathematics').first()).toBeVisible();

  // Log a practice exam: ensure Subject select shows clean name (no "sigma"), pick NEAP + year 2023 -> "NEAP 2023"
  await page.getByRole('button', { name: 'Log assessment' }).click();
  await expect(page.locator('select option', { hasText: 'Specialist Mathematics' }).first()).toHaveText(
    'Specialist Mathematics',
  );
  await page.getByPlaceholder(/NEAP, VCAA, Insight/i).fill('NEA');
  await page.getByRole('button', { name: 'NEAP', exact: true }).click();
  await page.getByLabel('Paper year').selectOption('2023');
  await expect(page.getByPlaceholder('Company Year')).toHaveValue('NEAP 2023');
  await page.getByRole('button', { name: 'Create & open' }).click();

  // Should land on Assessment page with Exam 1 (/40) and Exam 2 (/80)
  await expect(page.getByPlaceholder('Untitled assessment')).toHaveValue('NEAP 2023');
  await expect(page.getByLabel('Exam 1 (Tech-free) marks')).toBeVisible();
  await page.getByLabel('Exam 1 (Tech-free) marks').fill('34');
  await page.getByLabel('Exam 1 (Tech-free) marks').blur();
  await page.getByLabel('Exam 2 (Tech-active) marks').fill('61');
  await page.getByLabel('Exam 2 (Tech-active) marks').blur();

  await expect(page.getByText('95 / 120')).toBeVisible();
  await expect(page.getByText(/79\.2%/)).toBeVisible();

  // Add an error card & open phone QR upload modal
  await page.getByRole('button', { name: 'Add error card' }).click();
  await page.getByPlaceholder('Question (e.g. Q3b)').fill('Q3b');
  await page.getByPlaceholder('Question (e.g. Q3b)').blur();
  await expect(page.getByText('1 card')).toBeVisible();

  await page.getByRole('button', { name: /Phone/i }).last().click();
  await expect(page.getByRole('heading', { name: 'Upload photo from phone' })).toBeVisible();
  await expect(page.getByText('http://192.168.1.42:54321/u/mocktoken')).toBeVisible();
  await page.getByRole('button', { name: 'Done', exact: true }).click();

  // Navigate to Subject Overview: Simple mode hides Expected study score; Settings -> Appearance enables Advanced
  await page.getByRole('link', { name: /Specialist Mathematics/ }).first().click();
  await expect(page.getByRole('heading', { name: 'Specialist Mathematics' })).toBeVisible();
  await expect(page.getByText('Performance over time')).toBeVisible();
  await expect(page.getByText('Expected study score')).toHaveCount(0);

  // Verify Simple/Advanced toggle was removed from sidebar, and switch via Settings -> Appearance
  await expect(page.locator('aside').getByRole('button', { name: 'Advanced', exact: true })).toHaveCount(0);
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Appearance' }).click();
  await page.getByRole('button', { name: 'Advanced', exact: true }).click();
  await page.getByRole('link', { name: /Specialist Mathematics/ }).first().click();
  await expect(page.getByText('Expected study score')).toBeVisible();

  // Practice SAC supports selecting a School / Source (e.g. GWSC)
  await page.getByRole('button', { name: 'Log assessment' }).click();
  await page.getByRole('button', { name: 'Practice SAC', exact: true }).click();
  await page.getByPlaceholder(/GWSC, JMSS, Contour/i).fill('GWS');
  await page.getByRole('button', { name: 'GWSC', exact: true }).click();
  await expect(page.getByPlaceholder('Company Year')).toHaveValue('GWSC SAC');
  await page.getByRole('button', { name: 'Cancel' }).click();

  // Standalone Task Tracker: create task with urgency -> drawer -> check subtask -> URL attachment
  await page.getByRole('link', { name: /Task Tracker/i }).click();
  await expect(page.getByRole('heading', { name: 'Task Tracker' })).toBeVisible();
  await page.getByLabel('New task urgency').selectOption('urgent');
  const newTaskInput = page.getByPlaceholder(/Do Biz Math homework/i);
  await newTaskInput.fill('Do Biz Math homework');
  await newTaskInput.press('Enter');

  const drawer = page.getByRole('complementary', { name: 'Task details' });
  await expect(drawer).toBeVisible();
  await expect(drawer.locator('span').filter({ hasText: 'Urgent' }).first()).toBeVisible();
  await drawer.getByPlaceholder('Add a subtask…').fill('Exercise 4A Q1-5');
  await drawer.getByPlaceholder('Add a subtask…').press('Enter');
  await expect(drawer.getByRole('button', { name: 'Mark subtask complete' })).toBeVisible();
  await drawer.getByRole('button', { name: 'Mark subtask complete' }).click();
  await expect(drawer.getByText('1/1')).toBeVisible();

  await drawer.getByPlaceholder(/https:\/\/…/i).fill('https://vcaa.vic.edu.au');
  await drawer.getByRole('button', { name: 'Add link' }).click();
  await expect(drawer.getByText('https://vcaa.vic.edu.au').first()).toBeVisible();

  await drawer.getByRole('button', { name: 'Close drawer' }).click();
  await expect(page.getByText('Do Biz Math homework')).toBeVisible();
  await expect(page.locator('span').filter({ hasText: 'Urgent' }).first()).toBeVisible();
});
