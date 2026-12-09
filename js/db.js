import { SUPABASE_URL, SUPABASE_KEY, PHOTO_BUCKET } from "./config.js";

export const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const must = ({ data, error }) => {
  if (error) throw error;
  return data;
};

export const db = {
  tanks: () => sb.from("aq_tanks").select("*").order("created_at").then(must),
  equipment: () => sb.from("aq_equipment").select("*").order("created_at").then(must),
  settings: () => sb.from("aq_settings").select("*").maybeSingle().then(must),
  saveSettings: (row) => sb.from("aq_settings").upsert(row).then(must),

  addTank: (row) => sb.from("aq_tanks").insert(row).select().single().then(must),
  updateTank: (id, row) => sb.from("aq_tanks").update(row).eq("id", id).select().single().then(must),
  deleteTank: (id) => sb.from("aq_tanks").delete().eq("id", id).then(must),

  addEquipment: (row) => sb.from("aq_equipment").insert(row).select().single().then(must),
  updateEquipment: (id, row) => sb.from("aq_equipment").update(row).eq("id", id).select().single().then(must),
  deleteEquipment: (id) => sb.from("aq_equipment").delete().eq("id", id).then(must),

  async uploadPhoto(file, userId, tankId) {
    const blob = await resizeImage(file, 1400);
    const path = `${userId}/${tankId}/${Date.now()}.jpg`;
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
