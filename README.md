# جامع حسيبة | نسخة مستقلة

تطبيق عربي لإدارة حلقات القرآن الكريم من متصفح الهاتف والكمبيوتر. الواجهة HTML وCSS وJavaScript عبر Vite، والخادم دالة Supabase Edge باسم `hasiba`، والبيانات في PostgreSQL والصور في حاوية Storage خاصة (`hasiba-gifts`).

## ١. إعداد قاعدة البيانات
1. افتحي لوحة Supabase وأنشئي مشروعاً جديداً باسم خاص بجامع حسيبة.
2. افتحي **SQL Editor → New query** وشغّلي كامل محتوى `schema.sql` مرة واحدة.
3. أنشئي المشرفة الأساسية بالاستعلام التالي:
```sql
with generated as materialized (
  select string_agg(floor(get_byte(extensions.gen_random_bytes(1),0) * 10.0 / 256)::int::text, '' order by i) as pin
  from generate_series(1,16) i
)
select hasiba.set_owner('اسم المشرفة', pin), pin as private_login_number
from generated;
```

## ٢. نشر الخادم على Supabase
```sh
npx supabase@latest login
npx supabase@latest link --project-ref YOUR_PROJECT_REF
npx supabase@latest functions deploy hasiba --no-verify-jwt --use-api
```

## ٣. إعداد الواجهة وتشغيلها
انسخي `.env.example` إلى `.env.local` واملئي `VITE_SUPABASE_URL` و `VITE_SUPABASE_ANON_KEY` من مشروع حسيبة، ثم:
```sh
npm install
npm run dev
```
