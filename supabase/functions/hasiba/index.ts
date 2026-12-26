import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

const BUCKET = "hasiba-gifts";

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl;
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function bytesToDataUrl(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return "data:image/jpeg;base64," + btoa(bin);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const payload = await req.json();
    const action = payload?.action;

    if (action === "upload" && typeof payload?.image === "string") {
      const { data: check, error: checkErr } = await supabase.rpc("hasiba_api", {
        payload: { ...payload, image: undefined },
      });
      if (checkErr || check?.error || check?.expired) {
        return new Response(JSON.stringify(check ?? { error: checkErr?.message }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const bytes = dataUrlToBytes(payload.image);
      if (bytes.byteLength > 300000) {
        return new Response(JSON.stringify({ error: "حجم الصورة يتجاوز الحد المسموح" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const photo = crypto.randomUUID();
      const { error: upErr } = await supabase.storage
        .from(BUCKET)
        .upload(`${photo}.jpg`, bytes, {
          contentType: "image/jpeg",
          upsert: false,
        });
      if (upErr) {
        return new Response(JSON.stringify({ error: "تعذّر رفع الصورة" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({ photo }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data, error } = await supabase.rpc("hasiba_api", { payload });
    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "pictures" && Array.isArray(payload?.keys) && !data?.error) {
      const pictures: (string | null)[] = [];
      for (const k of payload.keys) {
        const { data: blob, error: dlErr } = await supabase.storage
          .from(BUCKET)
          .download(`${k}.jpg`);
        if (dlErr || !blob) {
          pictures.push(null);
        } else {
          pictures.push(bytesToDataUrl(new Uint8Array(await blob.arrayBuffer())));
        }
      }
      return new Response(JSON.stringify({ pictures }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify(data), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "خطأ غير متوقع" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
