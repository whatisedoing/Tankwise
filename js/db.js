import { SUPABASE_URL, SUPABASE_KEY, PHOTO_BUCKET } from "./config.js";

export const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const must = ({ data, error }) => {
  if (error) throw error;
  return data;
};

// Supabase returns at most 1000 rows per request, so read big tables in pages.
async function fetchAll(table, orderCol) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const rows = await sb.from(table).select("*").order(orderCol).range(from, from + 999).then(must);
    out.push(...rows);
    if (rows.length < 1000) break;
  }
  return out;
}

export const db = {
  tanks: () => sb.from("aq_tanks").select("*").order("created_at").then(must),
  equipment: () => sb.from("aq_equipment").select("*").order("created_at").then(must),
  settings: () => sb.from("aq_settings").select("*").maybeSingle().then(must),
  saveSettings: (row) => sb.from("aq_settings").upsert(row).then(must),

  pushSubs: () => sb.from("aq_push_subs").select("id,endpoint,label").then(must),
  savePushSub: (row) => sb.from("aq_push_subs").upsert(row, { onConflict: "endpoint" }).then(must),
  deletePushSub: (endpoint) => sb.from("aq_push_subs").delete().eq("endpoint", endpoint).then(must),
  reminders: () => sb.from("aq_reminders").select("id,task_id,fire_at").is("sent_at", null).limit(2000).then(must),
  addReminders: (rows) => sb.from("aq_reminders").upsert(rows, { onConflict: "task_id,fire_at", ignoreDuplicates: true }).then(must),
  deleteReminders: (ids) => sb.from("aq_reminders").delete().in("id", ids).then(must),

  addTank: (row) => sb.from("aq_tanks").insert(row).select().single().then(must),
  updateTank: (id, row) => sb.from("aq_tanks").update(row).eq("id", id).select().single().then(must),
  deactivateTank: async (id) => { await sb.from("aq_tasks").update({ is_active: false }).eq("tank_id", id).then(must); await sb.from("aq_equipment").update({ is_active: false }).eq("tank_id", id).then(must); },
  deleteTank: (id) => sb.from("aq_tanks").delete().eq("id", id).then(must),

  addEquipment: (row) => sb.from("aq_equipment").insert(row).select().single().then(must),
  updateEquipment: (id, row) => sb.from("aq_equipment").update(row).eq("id", id).select().single().then(must),
  deleteEquipment: (id) => sb.from("aq_equipment").delete().eq("id", id).then(must),

  tasks: () => fetchAll("aq_tasks", "created_at"),
  addTask: (row) => sb.from("aq_tasks").insert(row).select().single().then(must),
  addTasks: (rows) => sb.from("aq_tasks").insert(rows).select().then(must),
  updateTask: (id, row) => sb.from("aq_tasks").update(row).eq("id", id).select().single().then(must),
  deleteTask: (id) => sb.from("aq_tasks").delete().eq("id", id).then(must),

  logs: () => fetchAll("aq_task_logs", "done_at"),
  addLogs: (rows) => sb.from("aq_task_logs").insert(rows).select().then(must),
  updateLog: (id, row) => sb.from("aq_task_logs").update(row).eq("id", id).select().single().then(must),
  deleteLog: (id) => sb.from("aq_task_logs").delete().eq("id", id).then(must),

  badges: () => fetchAll("aq_badges", "earned_at"),
  addBadges: (rows) => sb.from("aq_badges").upsert(rows, { onConflict: "user_id,badge_key", ignoreDuplicates: true }).then(must),

  stripTypes: () => fetchAll("aq_strip_types", "created_at"),
  addStripType: (row) => sb.from("aq_strip_types").insert(row).select().single().then(must),
  updateStripType: (id, row) => sb.from("aq_strip_types").update(row).eq("id", id).select().single().then(must),
  deleteStripType: (id) => sb.from("aq_strip_types").delete().eq("id", id).then(must),
  stripParams: () => fetchAll("aq_strip_params", "sort_order"),
  addStripParams: (rows) => sb.from("aq_strip_params").insert(rows).select().then(must),
  updateStripParam: (id, row) => sb.from("aq_strip_params").update(row).eq("id", id).select().single().then(must),
  deleteStripParam: (id) => sb.from("aq_strip_params").delete().eq("id", id).then(must),
  tests: () => fetchAll("aq_tests", "tested_at"),
  addTest: (row) => sb.from("aq_tests").insert(row).select().single().then(must),
  deleteTest: (id) => sb.from("aq_tests").delete().eq("id", id).then(must),
  testValues: () => fetchAll("aq_test_values", "created_at"),
  updateTest: (id, row) => sb.from("aq_tests").update(row).eq("id", id).select().single().then(must),
  updateTestValue: (id, row) => sb.from("aq_test_values").update(row).eq("id", id).select().single().then(must),
  deleteTestValue: (id) => sb.from("aq_test_values").delete().eq("id", id).then(must),
  addTestValues: (rows) => sb.from("aq_test_values").insert(rows).select().then(must),

  livestock: () => fetchAll("aq_livestock", "created_at"),
  addLivestock: (row) => sb.from("aq_livestock").insert(row).select().single().then(must),
  updateLivestock: (id, row) => sb.from("aq_livestock").update(row).eq("id", id).select().single().then(must),
  deleteLivestock: (id) => sb.from("aq_livestock").delete().eq("id", id).then(must),

  events: () => fetchAll("aq_events", "happened_at"),
  addEvent: (row) => sb.from("aq_events").insert(row).select().single().then(must),
  addEvents: (rows) => sb.from("aq_events").insert(rows).select().then(must),
  updateEvent: (id, row) => sb.from("aq_events").update(row).eq("id", id).select().single().then(must),
  deleteEvent: (id) => sb.from("aq_events").delete().eq("id", id).then(must),
  dayNotes: () => fetchAll("aq_day_notes", "day"),
  saveDayNote: (row) => sb.from("aq_day_notes").upsert(row, { onConflict: "tank_id,day" }).select().single().then(must),
  deleteDayNote: (id) => sb.from("aq_day_notes").delete().eq("id", id).then(must),
  attachments: () => fetchAll("aq_attachments", "created_at"),
  addAttachment: (row) => sb.from("aq_attachments").insert(row).select().single().then(must),
  updateAttachment: (id, row) => sb.from("aq_attachments").update(row).eq("id", id).select().single().then(must),
  deleteAttachment: (id) => sb.from("aq_attachments").delete().eq("id", id).then(must),
  mediaChanges: () => fetchAll("aq_media_changes", "changed_on"),
  addMediaChanges: (rows) => sb.from("aq_media_changes").insert(rows).select().then(must),
  updateMediaChange: (id, row) => sb.from("aq_media_changes").update(row).eq("id", id).select().single().then(must),
  deleteMediaChange: (id) => sb.from("aq_media_changes").delete().eq("id", id).then(must),
  bulkInsert: async (table, rows, size = 200) => { const out = []; for (let i = 0; i < rows.length; i += size) out.push(...(await sb.from(table).insert(rows.slice(i, i + size)).select().then(must))); return out; },

  photos: () => fetchAll("aq_photos", "created_at"),
  addPhoto: (row) => sb.from("aq_photos").insert(row).select().single().then(must),
  updatePhoto: (id, row) => sb.from("aq_photos").update(row).eq("id", id).select().single().then(must),
  deletePhoto: (id) => sb.from("aq_photos").delete().eq("id", id).then(must),
  media: () => fetchAll("aq_filter_media", "level"),
  addMedia: (row) => sb.from("aq_filter_media").insert(row).select().single().then(must),
  updateMedia: (id, row) => sb.from("aq_filter_media").update(row).eq("id", id).select().single().then(must),
  deleteMedia: (id) => sb.from("aq_filter_media").delete().eq("id", id).then(must),

  async uploadPhoto(file, userId, tankId) {
    const blob = await resizeImage(file, 1400);
    const path = `${userId}/${tankId}/${Date.now()}${Math.random().toString(36).slice(2, 6)}.jpg`;
    const { error } = await sb.storage.from(PHOTO_BUCKET).upload(path, blob, { contentType: "image/jpeg", upsert: false });
    if (error) throw error;
    return path;
  },
  async removePhoto(path) {
    if (!path) return;
    await sb.storage.from(PHOTO_BUCKET).remove([path]);
  },
  async signedUrls(paths) {
    if (!paths.length) return {};
    const { data, error } = await sb.storage.from(PHOTO_BUCKET).createSignedUrls(paths, 3600);
    if (error) throw error;
    const out = {};
    (data || []).forEach((d) => { if (d.signedUrl) out[d.path] = d.signedUrl; });
    return out;
  },
};

// Shrinks big phone photos before upload so they stay small and quick.
export async function resizeImage(file, max = 1400) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  return await new Promise((res) => c.toBlob(res, "image/jpeg", 0.85));
}
