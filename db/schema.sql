-- Aliko Event — schéma PostgreSQL (Neon). Déjà appliqué sur le projet Neon "aliko-event".

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  password_hash text NOT NULL,
  name text NOT NULL,
  phone text,
  role text NOT NULL DEFAULT 'customer' CHECK (role IN ('customer','admin')),
  lang text NOT NULL DEFAULT 'fr' CHECK (lang IN ('fr','en','sw')),
  created_at timestamptz NOT NULL DEFAULT now(),
  email_verified_at timestamptz DEFAULT now()  -- NULL = compte créé dans l'app, pas encore vérifié par code
);
CREATE UNIQUE INDEX users_email_key ON users (lower(email));

CREATE TABLE orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  template_id text NOT NULL,
  category text NOT NULL,
  tier text NOT NULL CHECK (tier IN ('essentiel','standard','premium')),
  guest_limit integer NOT NULL DEFAULT 50 CHECK (guest_limit IN (50,100,200,300,500,1000)),
  amount_usd_cents integer NOT NULL CHECK (amount_usd_cents > 0),
  currency text NOT NULL CHECK (currency IN ('USD','CDF')),
  amount integer NOT NULL CHECK (amount > 0),            -- cents si USD, francs si CDF
  payment_method text NOT NULL CHECK (payment_method IN ('mobile','card','test')),
  phone text,
  reference text NOT NULL UNIQUE,
  flexpay_order_number text UNIQUE,
  provider_reference text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','failed','cancelled','refunded')),
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz
);
CREATE INDEX orders_user_idx ON orders (user_id, created_at DESC);

-- Journal brut des notifications du prestataire (idempotence + preuve)
CREATE TABLE payment_events (
  id bigserial PRIMARY KEY,
  provider text NOT NULL,
  event_key text NOT NULL UNIQUE,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid UNIQUE REFERENCES orders(id) ON DELETE RESTRICT, -- NULL tant que le brouillon n'a pas de commande (statut 'unpaid')
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slug text NOT NULL UNIQUE,
  template_id text NOT NULL,
  category text NOT NULL,
  tier text NOT NULL CHECK (tier IN ('essentiel','standard','premium')),
  guest_limit integer NOT NULL DEFAULT 50 CHECK (guest_limit IN (50,100,200,300,500,1000)),
  status text NOT NULL DEFAULT 'awaiting_payment'
    CHECK (status IN ('unpaid','awaiting_payment','draft','published','suspended','archived')),
  content jsonb NOT NULL DEFAULT '{}'::jsonb,
  event_date date,
  expires_at timestamptz,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX invitations_user_idx ON invitations (user_id, created_at DESC);

CREATE TABLE rsvps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_id uuid NOT NULL REFERENCES invitations(id) ON DELETE CASCADE,
  name text NOT NULL,
  phone text,
  email text,
  attendance text NOT NULL CHECK (attendance IN ('yes','no','maybe')),
  party_size integer NOT NULL DEFAULT 1 CHECK (party_size BETWEEN 1 AND 10),
  message text,
  drink text,
  ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX rsvps_invitation_idx ON rsvps (invitation_id, created_at DESC);

CREATE TABLE abuse_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_id uuid NOT NULL REFERENCES invitations(id) ON DELETE CASCADE,
  reason text NOT NULL,
  details text,
  ip_hash text,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','reviewed','dismissed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE rate_limits (
  key text PRIMARY KEY,
  window_start timestamptz NOT NULL DEFAULT now(),
  count integer NOT NULL DEFAULT 0
);

CREATE TABLE audit_log (
  id bigserial PRIMARY KEY,
  actor text,
  action text NOT NULL,
  entity text,
  entity_id text,
  meta jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Invités nommés : chacun reçoit un lien personnel (?g=token) et un pass QR
CREATE TABLE guests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_id uuid NOT NULL REFERENCES invitations(id) ON DELETE CASCADE,
  name text NOT NULL,
  token text NOT NULL UNIQUE,
  checked_in_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX guests_invitation_idx ON guests (invitation_id, created_at);

-- « Mots doux » : messages publics laissés par les invités
CREATE TABLE guestbook (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_id uuid NOT NULL REFERENCES invitations(id) ON DELETE CASCADE,
  guest_id uuid REFERENCES guests(id) ON DELETE SET NULL,
  name text NOT NULL,
  message text NOT NULL,
  hidden boolean NOT NULL DEFAULT false,
  ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX guestbook_invitation_idx ON guestbook (invitation_id, created_at DESC);

ALTER TABLE rsvps ADD COLUMN guest_id uuid REFERENCES guests(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX rsvps_guest_uidx ON rsvps (guest_id) WHERE guest_id IS NOT NULL;

-- Notifications de l'organisateur (réponses des invités, mots doux)
CREATE TABLE notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  invitation_id uuid NOT NULL REFERENCES invitations(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('rsvp','rsvp_update','guestbook')),
  title text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notifications_user_idx ON notifications (user_id, created_at DESC);
CREATE INDEX notifications_unread_idx ON notifications (user_id) WHERE read_at IS NULL;

-- Réinitialisation du mot de passe (le jeton n'est jamais stocké en clair)
CREATE TABLE password_resets (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX password_resets_user_idx ON password_resets (user_id);

-- Abonnements aux notifications push (un par appareil)
CREATE TABLE push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX push_subscriptions_user_idx ON push_subscriptions (user_id);

-- Codes de connexion à usage unique envoyés par e-mail (un seul code actif par adresse)
CREATE TABLE login_codes (
  email text PRIMARY KEY,
  code_hash text NOT NULL,
  attempts int NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Date à laquelle le client a supprimé l'invitation d'une commande payée (signalée à l'admin pour remboursement éventuel)
ALTER TABLE orders ADD COLUMN invitation_deleted_at timestamptz;

-- Type d'invité : seul(e) ou en couple (la réponse compte alors 2 personnes)
ALTER TABLE guests ADD COLUMN party_type text NOT NULL DEFAULT 'single' CHECK (party_type IN ('single','couple'));

-- ───────── Garde-fous d'intégrité (appliqués en base, indépendamment du code) ─────────
ALTER TABLE orders ADD CONSTRAINT orders_paid_has_date CHECK (status NOT IN ('paid','refunded') OR paid_at IS NOT NULL);
ALTER TABLE orders ADD CONSTRAINT orders_usd_amount CHECK (currency <> 'USD' OR amount = amount_usd_cents);
ALTER TABLE invitations ADD CONSTRAINT invitations_published_complete CHECK (status <> 'published' OR (published_at IS NOT NULL AND event_date IS NOT NULL AND expires_at IS NOT NULL));
ALTER TABLE invitations ADD CONSTRAINT invitations_expiry_needs_date CHECK (expires_at IS NULL OR event_date IS NOT NULL);
ALTER TABLE users ADD CONSTRAINT users_email_clean CHECK (email = lower(btrim(email)));
ALTER TABLE rsvps ADD CONSTRAINT rsvps_no_party CHECK (attendance <> 'no' OR party_size = 1);
ALTER TABLE rsvps ADD CONSTRAINT rsvps_party_max2 CHECK (party_size <= 2) NOT VALID;
ALTER TABLE rsvps ADD CONSTRAINT rsvps_text_len CHECK (char_length(name) BETWEEN 1 AND 80 AND (message IS NULL OR char_length(message) <= 300));
ALTER TABLE settings ADD CONSTRAINT settings_object CHECK (jsonb_typeof(value) = 'object');
-- Déclencheurs : orders_guard (commande payée figée, pas de retour en arrière), invitations_guard (propriétaire/catégorie figés ; formule, capacité et commande modifiables seulement tant que le statut est 'unpaid',
-- pas d'activation sans commande payée correspondant à la formule, pas de réactivation après remboursement), guests_cap (capacité d'invités), same_invitation_guard
-- (un invité ne répond que pour sa propre invitation), last_admin_guard (toujours un administrateur actif), append_only (journal et événements de paiement).
-- Corps des fonctions : voir la migration « garde-fous » appliquée sur Neon.

-- Billetterie : les organisateurs vendent leurs billets, Aliko Event prélève 1 % de commission par commande.
CREATE TABLE events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  kind text NOT NULL DEFAULT 'concert',
  venue text NOT NULL DEFAULT '',
  city text NOT NULL DEFAULT '',
  starts_at timestamptz NOT NULL,
  cover_url text,
  nominative boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX events_org_idx ON events (organizer_id, created_at DESC);
CREATE INDEX events_pub_idx ON events (status, starts_at);
CREATE TABLE ticket_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name text NOT NULL,
  price_usd_cents integer NOT NULL CHECK (price_usd_cents >= 0),
  quantity integer NOT NULL CHECK (quantity > 0),
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ticket_types_event_idx ON ticket_types (event_id);
CREATE TABLE ticket_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
  buyer_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  items jsonb NOT NULL,                       -- [{typeId, qty}]
  holders jsonb NOT NULL DEFAULT '[]'::jsonb, -- noms des porteurs (événements nominatifs)
  total_usd_cents integer NOT NULL CHECK (total_usd_cents >= 0),
  commission_usd_cents integer NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD','CDF')),
  amount integer NOT NULL,
  payment_method text NOT NULL DEFAULT 'test',
  reference text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','failed','cancelled','refunded')),
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz
);
CREATE INDEX ticket_orders_buyer_idx ON ticket_orders (buyer_id, created_at DESC);
CREATE INDEX ticket_orders_event_idx ON ticket_orders (event_id, status);
CREATE TABLE tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES ticket_orders(id) ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
  ticket_type_id uuid NOT NULL REFERENCES ticket_types(id) ON DELETE RESTRICT,
  buyer_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  code text NOT NULL UNIQUE,
  holder_name text,
  status text NOT NULL DEFAULT 'valid' CHECK (status IN ('valid','used','void')),
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tickets_event_idx ON tickets (event_id);
CREATE INDEX tickets_buyer_idx ON tickets (buyer_id, created_at DESC);

-- Reversement aux organisateurs : coordonnées de paiement et journal des versements effectués par l'administrateur.
CREATE TABLE organizer_payout_info (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  operator text NOT NULL CHECK (operator IN ('airtel','orange','mpesa','banque')),
  phone text NOT NULL,
  holder_name text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  amount_usd_cents integer NOT NULL CHECK (amount_usd_cents > 0),
  operator text, destination text, reference text, note text,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX payouts_org_idx ON payouts (organizer_id, created_at DESC);

-- Annulation d'événement et remboursement des billets.
ALTER TABLE events ADD COLUMN IF NOT EXISTS cancelled_at timestamptz;      -- renseigné = annulé avec remboursement (sinon « suspendu » par l'admin)
ALTER TABLE events ADD COLUMN IF NOT EXISTS cancel_reason text;
ALTER TABLE ticket_orders ADD COLUMN IF NOT EXISTS refunded_at timestamptz; -- commande remboursée (billets annulés)
ALTER TABLE ticket_orders ADD COLUMN IF NOT EXISTS refund_reason text;
ALTER TABLE ticket_orders ADD COLUMN IF NOT EXISTS refund_done_at timestamptz; -- argent effectivement rendu à l'acheteur
ALTER TABLE ticket_orders ADD COLUMN IF NOT EXISTS refund_note text;
CREATE INDEX IF NOT EXISTS ticket_orders_refund_idx ON ticket_orders (status, refund_done_at);

-- SaaSpay (agrégateur de paiement) : identifiant de la session de paiement hébergée
ALTER TABLE orders ADD COLUMN IF NOT EXISTS saspay_session_id text;
ALTER TABLE ticket_orders ADD COLUMN IF NOT EXISTS saspay_session_id text;
CREATE INDEX IF NOT EXISTS orders_saspay_idx ON orders (saspay_session_id) WHERE saspay_session_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ticket_orders_saspay_idx ON ticket_orders (saspay_session_id) WHERE saspay_session_id IS NOT NULL;

-- Hôtellerie : hôtels (ajoutés par l'admin), chambres et demandes de réservation (sans paiement en ligne)
CREATE TABLE IF NOT EXISTS hotels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  city text NOT NULL,
  address text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  stars int NOT NULL DEFAULT 3 CHECK (stars BETWEEN 1 AND 5),
  phone text NOT NULL DEFAULT '',
  whatsapp text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  amenities jsonb NOT NULL DEFAULT '[]'::jsonb,
  photos jsonb NOT NULL DEFAULT '[]'::jsonb,
  published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS hotels_city_idx ON hotels (city) WHERE published;

CREATE TABLE IF NOT EXISTS hotel_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id uuid NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  price_usd_cents int NOT NULL CHECK (price_usd_cents >= 0),
  capacity int NOT NULL DEFAULT 2 CHECK (capacity BETWEEN 1 AND 20),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS hotel_rooms_hotel_idx ON hotel_rooms (hotel_id);

CREATE TABLE IF NOT EXISTS hotel_bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE,
  hotel_id uuid NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  room_id uuid REFERENCES hotel_rooms(id) ON DELETE SET NULL,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  guest_name text NOT NULL,
  phone text NOT NULL,
  check_in date NOT NULL,
  check_out date NOT NULL,
  guests int NOT NULL DEFAULT 1 CHECK (guests BETWEEN 1 AND 20),
  note text NOT NULL DEFAULT '',
  estimated_usd_cents int NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','declined','cancelled')),
  admin_note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (check_out > check_in)
);
CREATE INDEX IF NOT EXISTS hotel_bookings_user_idx ON hotel_bookings (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS hotel_bookings_status_idx ON hotel_bookings (status, created_at DESC);

-- Étape 0 (v3 Super-App) : rôles multiples par compte, réservations en attente, index du journal d'audit
CREATE TABLE IF NOT EXISTS user_roles (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('organizer','hotelier','transport_company','boarding_agent','admin')),
  scope_id uuid, -- hôtel ou compagnie concernés (null = rôle global)
  granted_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS user_roles_unique ON user_roles (user_id, role, COALESCE(scope_id, '00000000-0000-0000-0000-000000000000'::uuid));
CREATE INDEX IF NOT EXISTS user_roles_role_idx ON user_roles (role);
INSERT INTO user_roles (user_id, role) SELECT id, 'admin' FROM users WHERE role = 'admin' ON CONFLICT DO NOTHING;
INSERT INTO user_roles (user_id, role) SELECT DISTINCT organizer_id, 'organizer' FROM events ON CONFLICT DO NOTHING;

-- Réservation en attente de paiement (billet, trajet, chambre, pack) : expire automatiquement (~15 min)
CREATE TABLE IF NOT EXISTS reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('ticket','transport','hotel','pack')),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ref_id text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  amount_usd_cents int NOT NULL DEFAULT 0 CHECK (amount_usd_cents >= 0), -- toujours calculé côté serveur
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','expired','cancelled')),
  expires_at timestamptz NOT NULL,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS reservations_pending_idx ON reservations (expires_at) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS reservations_user_idx ON reservations (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS audit_log_action_idx ON audit_log (action, created_at DESC);

-- Messages du formulaire de contact du site vitrine (questions, candidatures de partenaires).
CREATE TABLE IF NOT EXISTS contact_messages (
  id bigserial PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('question','hotel','transport','organizer','other')),
  name text NOT NULL,
  contact text NOT NULL,
  organization text,
  message text NOT NULL,
  lang text NOT NULL DEFAULT 'fr',
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','done')),
  ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS contact_messages_status_idx ON contact_messages (status, created_at DESC);

-- Vérification de l'e-mail à l'inscription (app) : les comptes existants sont considérés vérifiés.
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified_at timestamptz DEFAULT now();

-- Étape 2 (app native) : un brouillon 'unpaid' existe sans commande ; le client choisit sa formule puis paie depuis l'app.
-- Migration appliquée sur Neon : invitations.order_id nullable ; statut 'unpaid' ajouté ; invitations_guard réécrit :
--   * user_id et category figés ; order_id, tier et guest_limit figés sauf quand OLD.status = 'unpaid' ;
--   * passage de 'awaiting_payment'/'unpaid' vers un autre statut seulement si la commande est payée ET correspond (tier, guest_limit) ;
--   * pas de réactivation après remboursement.

-- Étape 5 (transport) : compagnies, départs, classes, commandes et billets de voyage (manifeste passagers inclus).
-- Tables créées sur Neon (migration « transport ») ; rôles transport_company / boarding_agent via user_roles.scope_id = id de la compagnie.
--   transport_companies(id, name, slug, mode boat|bus|both, phone, active, is_demo)
--   transport_trips(id, company_id, mode boat|bus, vessel, from_city, from_place, to_city, to_place, departs_at, arrives_at, stops, notes, status draft|published|cancelled, cancelled_at, cancel_reason)
--   transport_classes(id, trip_id, name, price_usd_cents, quantity, position)
--   transport_orders(id, trip_id, buyer_id, items [{classId,qty}], passengers [...], total_usd_cents, commission_usd_cents, currency, amount, payment_method, reference, status, saspay_session_id, paid_at, refunded_at, refund_reason, refund_done_at, refund_note)
--   transport_tickets(id, order_id, trip_id, class_id, buyer_id, code 'TR-…', full_name, phone, id_type, id_number, emergency_name, emergency_phone, status valid|boarded|void, boarded_at, boarded_by)

-- Transport : retards annoncés par la compagnie (l'heure officielle ne change pas) et versements aux compagnies.
ALTER TABLE transport_trips ADD COLUMN IF NOT EXISTS delay_minutes integer NOT NULL DEFAULT 0 CHECK (delay_minutes >= 0 AND delay_minutes <= 1440);
ALTER TABLE transport_trips ADD COLUMN IF NOT EXISTS delay_note text;
ALTER TABLE transport_trips ADD COLUMN IF NOT EXISTS delay_at timestamptz;
CREATE TABLE IF NOT EXISTS transport_payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES transport_companies(id) ON DELETE RESTRICT,
  amount_usd_cents integer NOT NULL CHECK (amount_usd_cents > 0),
  reference text, note text,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS transport_payouts_company_idx ON transport_payouts (company_id, created_at DESC);

-- Étape 6 B (espace hôtelier) : arrivée enregistrée à la réception, auteur de la décision (hôtelier ou admin)
ALTER TABLE hotel_bookings ADD COLUMN IF NOT EXISTS checked_in_at timestamptz;
ALTER TABLE hotel_bookings ADD COLUMN IF NOT EXISTS decided_by uuid REFERENCES users(id) ON DELETE SET NULL;

-- Événements : champs propres à la catégorie (formateur, durée, remboursement…), voir src/lib/event-details.ts
ALTER TABLE events ADD COLUMN IF NOT EXISTS details jsonb NOT NULL DEFAULT '{}'::jsonb;
