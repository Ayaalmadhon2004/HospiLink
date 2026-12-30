# Notifications

All notifications go through `backend/src/services/notification.service.ts`.

```ts
import { notify } from '../services/notification.service';

await notify({
  type: 'SHIFT',                       // VITALS | INCIDENT | DISPATCH | APPOINTMENT | SHIFT | SYSTEM
  title: 'Shift starts in 1h',
  message: 'Night shift, ICU',
  link: '/staff',                      // internal frontend route (react-router path)
  recipients: {
    roles: ['NURSE'],                  // role filter (AND department when both given)
    department: 'ICU',
    userIds: ['...'],                  // always included (union)
    excludeUserId: actorId,            // never notify the actor
    hospitalId: '...',                 // or scopeUserId / excludeUserId => hospital of that user
  },
});
```

`notify` resolves users (same hospital), drops users whose `UserSettings` toggle for the
category is off (no settings row => schema defaults), stores rows with `createManyAndReturn`
and emits `new-notification` to room `user-<id>`. It never throws (errors are logged, `[]`
returned), so it is safe to call from controllers and cron jobs. An empty selector sends nothing.

For a cron job (shift/appointment reminders) call `notify` directly with `hospitalId` (or explicit
`userIds`); no request/actor is needed. De-duplicate in the job itself.

## Settings mapping

| type          | UserSettings toggle    | default |
|---------------|------------------------|---------|
| `VITALS`      | `criticalVitalsAlerts` | on      |
| `INCIDENT`    | `incidentEscalations`  | on      |
| `DISPATCH`    | `dispatchAlerts`       | on      |
| `APPOINTMENT` | `appointmentReminders` | on      |
| `SHIFT`       | `shiftReminders`       | off     |
| `SYSTEM`      | none, always delivered | -       |

## Who gets what

| Event (controller)                                          | Type        | Recipients                                              | Link            |
|-------------------------------------------------------------|-------------|---------------------------------------------------------|-----------------|
| Vitals recorded critical / edit makes a reading critical (`vitals`) | VITALS | patient's assigned doctor + DOCTOR/NURSE of the patient's department (actor included) | `/patients/:id` |
| Incident created (`incidents`)                              | INCIDENT    | ADMIN, DOCTOR, NURSE except actor                       | `/incidents`    |
| Incident severity raised (`PUT /incidents/:id`, LOW<MODERATE<ELEVATED<CRITICAL) | INCIDENT | same                              | `/incidents`    |
| Incident resolved (`PUT /incidents/:id` or `/status`)       | INCIDENT    | same                                                    | `/incidents`    |
| Dispatch call created (`dispatch`)                          | DISPATCH    | DISPATCHER + ADMIN except actor                         | `/dispatch`     |
| Unit assigned to call                                       | DISPATCH    | same                                                    | `/dispatch`     |
| Appointment created / schedule, status, doctor or room changed / cancelled (`appointments`) | APPOINTMENT | the doctor concerned (`Staff.userId`), except actor | `/appointments` |
| `POST /api/notifications/broadcast` (ADMIN)                 | SYSTEM      | everyone in the admin's hospital, or one `role`         | optional        |

Notes:
- `Appointment.doctorId` references `Staff`; the login `User` is `Staff.userId` (emails are never matched at runtime).
  A doctor without a login is logged and skipped.
- Scheduled reminders (`services/reminders.service.ts`): shifts (type `SHIFT`, link `/staff?shift=<id>`) and non-cancelled
  appointments (type `APPOINTMENT`, link `/appointments?reminder=<id>-<scheduledAt ms>`) that start within the next
  30 minutes. The recipient is the Staff member's login (`Staff.userId`; no login => skipped). There is **no in-process
  timer**: something external must call the endpoint below every minute (see "Scheduling").
  Idempotent and race-free: each reminder is first claimed with an insert into `ReminderLog` (unique `userId + kind + dedupeKey`,
  `ON CONFLICT DO NOTHING`), and only the caller that inserted the row sends it, so overlapping runs or several instances never
  duplicate. If nothing was delivered (the user's toggle is off, `notify` failed) the claim is released and a later run retries
  until the item starts. Late runs (Render sleeping) still remind while the item has not started. Message times are formatted
  in the hospital time zone (`Hospital.timezone`). Claims older than 7 days are pruned on each run.
- `POST /api/internal/run-reminders` runs one pass. Send header `x-reminders-secret: <REMINDERS_CRON_SECRET>` (compared in
  constant time). 404 when the env var is unset, 401 on a wrong secret. Returns `{ success, data: { shifts, appointments } }`
  (counts sent). It runs inside the web process on purpose: `new-notification` is pushed over Socket.io from there.

### Scheduling

Create a Render **Cron Job** (schedule `* * * * *`) with command:

```
curl -fsS -X POST -H "x-reminders-secret: $REMINDERS_CRON_SECRET" "$API_URL/api/internal/run-reminders"
```

with `API_URL` (the backend's public URL) and `REMINDERS_CRON_SECRET` (same value as on the web service) as env vars.
The request also wakes a sleeping web service. Any external scheduler works the same way (QStash, cron-job.org); running two
at once is harmless. After deploying run `prisma migrate deploy` (adds `ReminderLog`).

- Broadcast body: `{ title, message, role?: ADMIN|DOCTOR|NURSE|DISPATCHER, link?: "/internal-path" }`.

## Frontend

`hooks/useNotifications` listens for `new-notification`; `NotificationBell` shows a sonner toast
(error for VITALS, warning for INCIDENT/DISPATCH, info otherwise) with a "View" action, a type icon,
an All/Unread filter and "mark all as read". Clicking an item navigates to its `link`.
