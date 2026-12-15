-- Data contoh untuk pengembangan lokal
INSERT INTO users (email, name, role) VALUES
  ('admin@terranova.id','Admin TERRANOVA','admin'),
  ('host.bali@terranova.id','Kebun Ubud','host')
ON CONFLICT (email) DO NOTHING;

INSERT INTO farms (host_id, name, slug, description, province, city, published)
SELECT id, 'Kebun Organik Ubud', 'kebun-organik-ubud',
       'Farm experience dan eco-retreat di Ubud.', 'Bali', 'Ubud', true
FROM users WHERE email='host.bali@terranova.id'
ON CONFLICT (slug) DO NOTHING;

INSERT INTO packages (farm_id, tier, title, duration_days, price_idr, max_guests, published)
SELECT id, 'LITE', 'Paket 1 Hari + Farm Experience', 1, 450000, 12, true
FROM farms WHERE slug='kebun-organik-ubud';

INSERT INTO availability_slots (package_id, slot_date, capacity)
SELECT p.id, d::date, 12
FROM packages p, generate_series(current_date + 1, current_date + 30, interval '1 day') d
WHERE p.title='Paket 1 Hari + Farm Experience'
ON CONFLICT DO NOTHING;
