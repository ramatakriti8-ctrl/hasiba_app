import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
const client =
  url && key
    ? createClient(url, key, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      })
    : null;
export const sessionKey = "hasiba-session-" + url;

export async function request(action, fields = {}) {
  if (!client)
    throw Error("أكملي إعداد متغيرات Supabase ثم أعيدي بناء الموقع.");
  const { data, error } = await client.functions.invoke("hasiba", {
    body: { ...fields, action, token: sessionStorage.getItem(sessionKey) },
  });
  if (error || !data)
    throw Error("تعذّر الاتصال بالخادم. تحقّقي من الشبكة ونشر دالة hasiba.");
  if (data.expired || action === "logout")
    sessionStorage.removeItem(sessionKey);
  if (data.expired) window.location.reload();
  if (data.error) throw Error(data.error);
  if (action === "login") sessionStorage.setItem(sessionKey, data.token);
  return data;
}
