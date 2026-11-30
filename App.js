import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import React, { useState, useEffect, useCallback, useRef } from "react";
import { MapPin, Navigation2, User, Phone, Calendar, Users, Truck, ShieldAlert, Key, Eraser, LayoutDashboard, Landmark, ChevronRight, ChevronLeft, Clock, Bus, Loader2, CircleDot, Circle, AlertCircle, Building2, Plus, Trash2, Ticket as TicketIcon, Copy, Share2, Lock, BarChart3, Home as HomeIcon, Check, LogOut, Wallet, Smartphone, QrCode, X, AlertTriangle, Timer, TrendingUp, ClipboardCheck, ImagePlus, CheckCircle2, XCircle, UserPlus, Package, MessageCircle, } from "lucide-react";
/* ============================================================
   EASYTRANSPORT — infrastructure PWA (mobile-first)
   Palette (drapeau gabonais réinterprété, sobre) :
     fond #FAF8F4 · encre #17231F · primaire #146356
     accent #E3A62F · secondaire #1B3A5C · ligne #E4E0D6
   ============================================================ */
const TOKENS = {
    bg: "#FAF8F4",
    ink: "#17231F",
    inkSoft: "#5B685F",
    primary: "#146356",
    primarySoft: "#E4EFEA",
    accent: "#E3A62F",
    accentSoft: "#FBF0DB",
    navy: "#1B3A5C",
    navySoft: "#E7EDF3",
    line: "#E4E0D6",
    card: "#FFFFFF",
    danger: "#D14343",
};
const SEARCH_KEY = "easytransport_client_search"; // brouillon de recherche client, local uniquement
const CURRENT_TRANSPORTEUR_KEY = "easytransport_current_transporteur"; // session transporteur locale (confort, pas une source de vérité)
const LAST_TICKET_KEY = "easytransport_last_ticket"; // cache local du dernier billet, pour la consultation hors-ligne
const ADMIN_SESSION_KEY = "easytransport_admin_session"; // sessionStorage — s'efface à la fermeture de l'onglet
const ADMIN_EXISTS_HINT_KEY = "easytransport_admin_exists_hint"; // localStorage — mémorise sur cet appareil que le compte a été créé, pour que le bouton reste visible même si la vérification réseau échoue
// Ces trois-là restent volontairement locales à l'appareil (confort, pas des données
// partagées de la plateforme) : brouillon de recherche, session transporteur, cache du dernier billet.
function safeGet(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
    }
    catch (e) {
        return fallback;
    }
}
function safeSet(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    }
    catch (e) {
        /* stockage indisponible — on continue en mémoire seulement */
    }
}
const COMPANY_COLORS = ["#146356", "#1B3A5C", "#8A5A00", "#6B3FA0", "#0F6E56"];
/* ============================================================
   COUCHE DE DONNÉES — Supabase (base de données partagée réelle)
   Appelée directement en REST (fetch), sans SDK, pour rester
   compatible avec cet environnement d'aperçu.
   ============================================================ */
const SUPABASE_URL = "https://cyofszvdigqyshclvofq.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN5b2ZzenZkaWdxeXNoY2x2b2ZxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODgwMTYzOTAsImV4cCI6MjEwMzU5MjM5MH0.kfPWK1XXAX0KHtbkhU2M1IeUMmJuut9ek31AvxaNNlg";
const SB_HEADERS = {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    "Content-Type": "application/json",
};
async function sbSelect(table, params = "") {
    try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${params}`, { headers: SB_HEADERS });
        if (!res.ok)
            return [];
        return await res.json();
    }
    catch (e) {
        return [];
    }
}
async function sbInsert(table, row) {
    try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
            method: "POST",
            headers: { ...SB_HEADERS, Prefer: "return=representation" },
            body: JSON.stringify(row),
        });
        const data = await res.json().catch(() => null);
        return Array.isArray(data) ? data[0] : data;
    }
    catch (e) {
        return null;
    }
}
async function sbUpdate(table, id, patch) {
    try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?id=eq.${id}`, {
            method: "PATCH",
            headers: { ...SB_HEADERS, Prefer: "return=representation" },
            body: JSON.stringify(patch),
        });
        const data = await res.json().catch(() => null);
        return Array.isArray(data) ? data[0] : data;
    }
    catch (e) {
        return null;
    }
}
async function sbDelete(table, filterQuery) {
    try {
        await fetch(`${SUPABASE_URL}/rest/v1/${table}?${filterQuery}`, { method: "DELETE", headers: SB_HEADERS });
    }
    catch (e) {
        /* échec réseau — silencieux, l'appelant a déjà mis à jour son propre état */
    }
}
async function sbRpc(fn, args) {
    try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
            method: "POST",
            headers: SB_HEADERS,
            body: JSON.stringify(args),
        });
        return await res.json().catch(() => null);
    }
    catch (e) {
        return null; // requête réseau bloquée/échouée — jamais d'exception non gérée
    }
}
// PostgREST peut renvoyer un objet unique ou un tableau à un élément selon le type de
// retour de la fonction — on normalise ici pour les appels qui attendent une seule ligne.
function unwrapOne(data) {
    return Array.isArray(data) ? (data[0] || null) : data;
}
/* --- correspondance entre les colonnes de la base et les objets utilisés dans l'app --- */
function dbTripToApp(row) {
    return {
        id: row.id,
        transporterId: row.transporter_id,
        company: { name: row.company_name, initials: row.company_initials, color: row.company_color },
        departCity: row.depart_city,
        arrivalCity: row.arrival_city,
        date: row.travel_date,
        departTime: row.depart_time,
        arrivalTime: row.arrival_time,
        price: row.price,
        seats: row.seats,
        capacitySeats: row.capacity_seats,
        stops: row.stops || [],
    };
}
function appTripToDb(t) {
    return {
        transporter_id: t.transporterId,
        company_name: t.company.name,
        company_initials: t.company.initials,
        company_color: t.company.color,
        depart_city: t.departCity,
        arrival_city: t.arrivalCity,
        travel_date: t.date,
        depart_time: t.departTime,
        arrival_time: t.arrivalTime,
        price: t.price,
        seats: t.seats,
        capacity_seats: t.capacitySeats,
        stops: t.stops || [],
    };
}
function dbReservationToApp(row) {
    return {
        id: row.id,
        tripId: row.trip_id,
        reference: row.reference,
        personalCode: row.personal_code,
        passengerName: row.passenger_name,
        passengerPhone: row.passenger_phone,
        seats: row.seats,
        date: row.travel_date,
        route: row.route_label,
        paymentMethod: row.payment_method,
        baseTotal: row.base_total,
        fee: row.fee,
        totalPaid: row.total_paid,
        status: row.status,
        isTest: row.is_test,
        refundAmount: row.refund_amount,
        createdAt: row.created_at ? new Date(row.created_at).getTime() : null,
        validatedAt: row.validated_at ? new Date(row.validated_at).getTime() : null,
        cancelledAt: row.cancelled_at ? new Date(row.cancelled_at).getTime() : null,
    };
}
function appReservationToDb(r) {
    return {
        trip_id: r.tripId,
        reference: r.reference,
        personal_code: r.personalCode,
        passenger_name: r.passengerName,
        passenger_phone: r.passengerPhone,
        seats: r.seats,
        travel_date: r.date,
        route_label: r.route,
        payment_method: r.paymentMethod,
        base_total: r.baseTotal,
        fee: r.fee,
        total_paid: r.totalPaid,
        status: r.status,
        is_test: r.isTest || false,
    };
}
function dbTransporteurToApp(row, routes) {
    return {
        id: row.id,
        name: row.name,
        phone: row.phone,
        managerFirstName: row.manager_first_name,
        managerLastName: row.manager_last_name,
        logo: row.logo,
        color: row.color,
        initials: row.initials,
        routes: (routes || []).map(dbRouteToApp),
    };
}
function dbRouteToApp(row) {
    return { id: row.id, departCity: row.depart_city, arrivalCity: row.arrival_city, price: row.price, distanceKm: row.distance_km, durationMinutes: row.duration_minutes };
}
/* --- fonctions de haut niveau utilisées par les composants --- */
async function fetchRoutesForTransporteur(transporterId) {
    const rows = await sbSelect("routes", `transporter_id=eq.${transporterId}`);
    return rows.map(dbRouteToApp);
}
async function fetchAllTransporteurs() {
    const rows = await sbRpc("list_transporteurs_safe", {});
    return Array.isArray(rows) ? rows.map((t) => dbTransporteurToApp(t, [])) : [];
}
async function fetchTripsForTransporteur(transporterId) {
    const rows = await sbSelect("trips", `transporter_id=eq.${transporterId}&order=depart_time.asc`);
    return rows.map(dbTripToApp);
}
async function fetchAllReservations() {
    const rows = await sbRpc("list_all_reservations", {});
    return Array.isArray(rows) ? rows.map(dbReservationToApp) : [];
}
async function fetchReservationsForTrips(tripIds) {
    if (tripIds.length === 0)
        return [];
    const rows = await sbRpc("list_reservations_for_trips", { p_trip_ids: tripIds });
    return Array.isArray(rows) ? rows.map(dbReservationToApp) : [];
}
async function fetchLifetimeStats() {
    const rows = await sbSelect("lifetime_stats", "id=eq.1");
    return rows[0] ? { ticketsSold: rows[0].tickets_sold, commissionTotal: rows[0].commission_total } : { ticketsSold: 0, commissionTotal: 0 };
}
function makeInitials(name) {
    return name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() || "")
        .join("");
}
function genRef() {
    return "ET-" + Math.random().toString(36).slice(2, 8).toUpperCase();
}
// Règle 1 (1 ou 2 passagers) : 500 F par passager. Règle 2 (plus de 2 passagers) : 300 F par passager.
// Ces frais de plateforme ne sont jamais remboursés, même en cas d'annulation.
function computePlatformFee(passengers) {
    if (passengers < 1)
        return 0;
    return passengers <= 2 ? 500 * passengers : 300 * passengers;
}
const CANCELLATION_WINDOW_MS = 2 * 60 * 60 * 1000; // 2 heures
const PAYMENT_METHODS = [
    { id: "airtel", name: "Airtel Money", color: "#E4002B" },
    { id: "moov", name: "Moov Money", color: "#1B3A5C" },
];
function stripAccents(s) {
    return (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}
function makePersonalCode(nom, prenom, telephone) {
    const cleanLetters = (s) => stripAccents(s).replace(/[^a-zA-Z]/g, "").toUpperCase();
    const n = cleanLetters(nom).slice(0, 2).padEnd(2, "X");
    const p = cleanLetters(prenom).slice(0, 2).padEnd(2, "X");
    const digits = (telephone || "").replace(/\D/g, "");
    const last4 = digits.slice(-4).padStart(4, "0");
    return `${n}${p}${last4}`;
}
function formatCountdown(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const h = String(Math.floor(total / 3600)).padStart(2, "0");
    const m = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
    const s = String(total % 60).padStart(2, "0");
    return `${h}:${m}:${s}`;
}
function todayStr() {
    return new Date().toISOString().split("T")[0];
}
function isToday(ms) {
    if (!ms)
        return false;
    const d = new Date(ms);
    const t = new Date();
    return d.getFullYear() === t.getFullYear() && d.getMonth() === t.getMonth() && d.getDate() === t.getDate();
}
/* ---------- petits composants d'UI partagés ---------- */
function Field({ icon: Icon, label, children }) {
    return (_jsxs("label", { className: "block", children: [_jsxs("span", { className: "mb-1.5 flex items-center gap-1.5 text-[13px] font-medium", style: { color: TOKENS.inkSoft }, children: [_jsx(Icon, { size: 14, strokeWidth: 2 }), label] }), children] }));
}
const inputBase = "w-full rounded-xl border bg-white px-3.5 py-3 text-[15px] outline-none transition focus:ring-2";
function TopBar({ title, onBack, right }) {
    return (_jsxs("div", { className: "sticky top-0 z-10 flex items-center gap-3 border-b px-4 py-4", style: { background: TOKENS.bg, borderColor: TOKENS.line }, children: [onBack && (_jsx("button", { onClick: onBack, className: "flex h-9 w-9 items-center justify-center rounded-full active:scale-95", style: { background: TOKENS.card, border: `1px solid ${TOKENS.line}` }, "aria-label": "Retour", children: _jsx(ChevronLeft, { size: 18, color: TOKENS.ink }) })), _jsx("h1", { className: "flex-1 text-[17px] font-bold tracking-tight", style: { color: TOKENS.ink }, children: title }), right] }));
}
function StatCard({ icon: Icon, value, label, color }) {
    return (_jsxs("div", { className: "flex-1 rounded-2xl p-4", style: { background: TOKENS.card, border: `1px solid ${TOKENS.line}` }, children: [_jsx("div", { className: "mb-2 flex h-8 w-8 items-center justify-center rounded-full", style: { background: color + "1A" }, children: _jsx(Icon, { size: 15, color: color }) }), _jsx("p", { className: "text-[20px] font-black", style: { color: TOKENS.ink }, children: value }), _jsx("p", { className: "text-[12px]", style: { color: TOKENS.inkSoft }, children: label })] }));
}
/* ---------- ACCUEIL ---------- */
function HomeScreen({ onSelect }) {
    const tapCount = useRef(0);
    const tapTimer = useRef(null);
    const [hasAdminAccount, setHasAdminAccount] = useState(() => safeGet(ADMIN_EXISTS_HINT_KEY, false) === true);
    useEffect(() => {
        if (hasAdminAccount)
            return; // déjà su localement, pas besoin de re-vérifier le réseau
        sbRpc("admin_account_exists", {}).then((res) => {
            const exists = unwrapOne(res) === true;
            if (exists) {
                setHasAdminAccount(true);
                safeSet(ADMIN_EXISTS_HINT_KEY, true);
            }
        });
    }, [hasAdminAccount]);
    const handleSecretTap = () => {
        tapCount.current += 1;
        clearTimeout(tapTimer.current);
        if (tapCount.current >= 3) {
            tapCount.current = 0;
            onSelect("admin-secret");
            return;
        }
        tapTimer.current = setTimeout(() => { tapCount.current = 0; }, 4000);
    };
    return (_jsxs("div", { onClick: handleSecretTap, className: "flex min-h-screen flex-col justify-between px-6 pb-8 pt-16", style: { background: TOKENS.bg }, children: [_jsxs("div", { children: [_jsx("div", { className: "mb-1 h-1 w-10 rounded-full", style: { background: TOKENS.accent } }), _jsxs("h1", { className: "text-[34px] font-black leading-[1.05] tracking-tight", style: { color: TOKENS.ink }, children: ["Easy", _jsx("span", { style: { color: TOKENS.primary }, children: "transport" })] }), _jsx("p", { className: "mt-2 text-[15px]", style: { color: TOKENS.inkSoft }, children: "R\u00E9servez votre place sur les lignes du Gabon, en quelques instants." })] }), _jsxs("div", { className: "mt-10 flex flex-col gap-3", children: [_jsxs("button", { onClick: () => onSelect("client"), className: "flex items-center justify-between rounded-2xl px-5 py-5 text-left active:scale-[0.98]", style: { background: TOKENS.primary }, children: [_jsxs("div", { children: [_jsx("p", { className: "text-[16px] font-bold text-white", children: "Je suis un client" }), _jsx("p", { className: "mt-0.5 text-[13px] text-white/75", children: "Chercher un trajet et r\u00E9server un billet" })] }), _jsx("div", { className: "flex h-10 w-10 items-center justify-center rounded-full bg-white/15", children: _jsx(User, { size: 18, color: "#fff" }) })] }), _jsxs("button", { onClick: () => onSelect("colis"), className: "flex items-center justify-between rounded-2xl px-5 py-5 text-left active:scale-[0.98]", style: { background: TOKENS.card, border: `1.5px solid ${TOKENS.line}` }, children: [_jsxs("div", { children: [_jsx("p", { className: "text-[16px] font-bold", style: { color: TOKENS.ink }, children: "Envoyer un colis" }), _jsx("p", { className: "mt-0.5 text-[13px]", style: { color: TOKENS.inkSoft }, children: "Envoyer et suivre un colis · frais plateforme 300 F" })] }), _jsx("div", { className: "flex h-10 w-10 items-center justify-center rounded-full", style: { background: TOKENS.accentSoft }, children: _jsx(Package, { size: 18, color: "#8A5A00" }) })] }), _jsxs("button", { onClick: () => onSelect("guichet-colis"), className: "flex items-center justify-between rounded-2xl px-5 py-4 text-left active:scale-[0.98]", style: { background: TOKENS.card, border: `1.5px solid ${TOKENS.line}` }, children: [_jsxs("div", { children: [_jsx("p", { className: "text-[14px] font-bold", style: { color: TOKENS.ink }, children: "Retrait au guichet" }), _jsx("p", { className: "mt-0.5 text-[12px]", style: { color: TOKENS.inkSoft }, children: "Saisir le code de retrait du colis" })] }), _jsx("div", { className: "flex h-9 w-9 items-center justify-center rounded-full", style: { background: TOKENS.primarySoft }, children: _jsx(Key, { size: 16, color: TOKENS.primary }) })] }), _jsxs("button", { onClick: () => onSelect("transporteur"), className: "flex items-center justify-between rounded-2xl px-5 py-5 text-left active:scale-[0.98]", style: { background: TOKENS.card, border: `1.5px solid ${TOKENS.line}` }, children: [_jsxs("div", { children: [_jsx("p", { className: "text-[16px] font-bold", style: { color: TOKENS.ink }, children: "Je suis un transporteur" }), _jsx("p", { className: "mt-0.5 text-[13px]", style: { color: TOKENS.inkSoft }, children: "G\u00E9rer mes lignes, mes d\u00E9parts et mes r\u00E9servations" })] }), _jsx("div", { className: "flex h-10 w-10 items-center justify-center rounded-full", style: { background: TOKENS.primarySoft }, children: _jsx(Truck, { size: 18, color: TOKENS.primary }) })] })] }), hasAdminAccount && (_jsxs("button", { onClick: () => onSelect("admin-secret"), className: "mx-auto mt-10 flex items-center gap-1.5 text-[12px]", style: { color: TOKENS.inkSoft }, children: [_jsx(ShieldAlert, { size: 13 }), " Acc\u00E8s Administrateur"] }))] }));
}
/* ============================================================
   INTERFACE CLIENT
   ============================================================ */
const DESTINATIONS = [
    "Akanda", "Bitam", "Booué", "Cocobeach", "Fougamou", "Franceville", "Gamba",
    "Kango", "Koulamoutou", "Lambaréné", "Lastoursville", "Lékoni", "Libreville",
    "Makokou", "Mayumba", "Médouneu", "Minvoul", "Mitzic", "Moanda", "Mounana",
    "Mouila", "Ndendé", "Ndjolé", "Ntoum", "Okondja", "Omboué", "Oyem",
    "Port-Gentil", "Tchibanga",
];
// Coordonnées approximatives (centre-ville) des localités gabonaises couvertes.
const CITY_COORDS = {
    "Akanda": [0.5167, 9.5000], "Bitam": [2.0833, 11.4833], "Booué": [-0.1000, 11.9333],
    "Cocobeach": [0.9833, 9.5833], "Fougamou": [-1.2167, 10.5833], "Franceville": [-1.6333, 13.5833],
    "Gamba": [-2.6500, 10.0000], "Kango": [0.2167, 10.1000], "Koulamoutou": [-1.1333, 12.4833],
    "Lambaréné": [-0.7000, 10.2333], "Lastoursville": [-0.8167, 12.7000], "Lékoni": [-1.5833, 14.2667],
    "Libreville": [0.4162, 9.4673], "Makokou": [0.5667, 12.8667], "Mayumba": [-3.4167, 10.6500],
    "Médouneu": [1.0167, 10.8167], "Minvoul": [2.1500, 12.1500], "Mitzic": [0.7833, 11.5667],
    "Moanda": [-1.5667, 13.2000], "Mounana": [-1.4000, 13.1833], "Mouila": [-1.8667, 11.0500],
    "Ndendé": [-2.4000, 11.3667], "Ndjolé": [-0.1833, 10.7500], "Ntoum": [0.3833, 9.7667],
    "Okondja": [-0.6667, 13.6833], "Omboué": [-1.5833, 9.2667], "Oyem": [1.6000, 11.5667],
    "Port-Gentil": [-0.7193, 8.7815], "Tchibanga": [-2.8500, 11.0167],
};
const ROAD_DETOUR_FACTOR = 1.3; // routes réelles ≈ 30% plus longues qu'à vol d'oiseau
const AVG_ROAD_SPEED_KMH = 55; // vitesse moyenne d'un bus interurbain au Gabon, arrêts compris
function findCityCoords(name) {
    const key = Object.keys(CITY_COORDS).find((k) => k.toLowerCase() === (name || "").trim().toLowerCase());
    return key ? CITY_COORDS[key] : null;
}
// Distance et durée estimées entre deux villes, calculées automatiquement à partir de
// leurs coordonnées (formule de Haversine) — approximatives, pas un calcul d'itinéraire réel.
function estimateRoute(cityA, cityB) {
    const a = findCityCoords(cityA);
    const b = findCityCoords(cityB);
    if (!a || !b)
        return null;
    const R = 6371;
    const dLat = ((b[0] - a[0]) * Math.PI) / 180;
    const dLon = ((b[1] - a[1]) * Math.PI) / 180;
    const s = Math.sin(dLat / 2) ** 2 + Math.cos((a[0] * Math.PI) / 180) * Math.cos((b[0] * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
    const straightKm = R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
    const distanceKm = Math.round(straightKm * ROAD_DETOUR_FACTOR);
    const durationMinutes = Math.round((distanceKm / AVG_ROAD_SPEED_KMH) * 60);
    return { distanceKm, durationMinutes };
}
function formatDuration(minutes) {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    if (h === 0)
        return `${m} min`;
    return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, "0")}`;
}
function addMinutesToTime(timeStr, minutesToAdd) {
    if (!timeStr)
        return "";
    const [h, m] = timeStr.split(":").map(Number);
    const total = ((h * 60 + m + minutesToAdd) % 1440 + 1440) % 1440;
    return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}
function ClientSearchForm({ onBack, onSubmit }) {
    const [form, setForm] = useState({ nom: "", prenom: "", telephone: "", depart: "", destination: "", date: "", passagers: 1 });
    const [geoStatus, setGeoStatus] = useState("idle");
    const [geoError, setGeoError] = useState("");
    const [errors, setErrors] = useState({});
    const [attempted, setAttempted] = useState(false);
    const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    const fetchByIp = useCallback(async () => {
        try {
            const res = await fetch("https://ipwho.is/");
            const data = await res.json();
            if (data && data.success !== false && data.city) {
                setForm((f) => ({ ...f, depart: data.city }));
                setGeoStatus("done-approx");
            }
            else {
                throw new Error("ville introuvable");
            }
        }
        catch (err) {
            setGeoStatus("error");
            setGeoError("Localisation indisponible ici — merci de saisir votre ville manuellement.");
        }
    }, []);
    const handleGeolocate = useCallback(() => {
        setGeoStatus("loading");
        setGeoError("");
        if (!("geolocation" in navigator)) {
            fetchByIp();
            return;
        }
        navigator.geolocation.getCurrentPosition(async (pos) => {
            const { latitude, longitude } = pos.coords;
            try {
                const res = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=fr`);
                const data = await res.json();
                const city = data.city || data.locality || data.principalSubdivision || "";
                if (city) {
                    setForm((f) => ({ ...f, depart: city }));
                    setGeoStatus("done");
                }
                else
                    throw new Error("ville introuvable");
            }
            catch (err) {
                setGeoStatus("error");
                setGeoError("Ville non identifiée — merci de la saisir manuellement.");
            }
        }, 
        // Le GPS précis est souvent bloqué dans cet aperçu (sandbox) — on bascule alors
        // sur une estimation par adresse IP, qui ne demande aucune permission navigateur.
        () => fetchByIp(), { enableHighAccuracy: true, timeout: 6000 });
    }, [fetchByIp]);
    const validate = () => {
        const e = {};
        if (!form.nom.trim())
            e.nom = "Requis";
        if (!form.prenom.trim())
            e.prenom = "Requis";
        if (!/^[+]?[0-9\s\-().]{6,}$/.test(form.telephone.trim()))
            e.telephone = "Numéro invalide";
        if (!form.depart.trim())
            e.depart = "Requis";
        if (!form.destination.trim())
            e.destination = "Requis";
        if (form.depart.trim().toLowerCase() === form.destination.trim().toLowerCase() && form.destination)
            e.destination = "Différent du départ";
        if (!form.date)
            e.date = "Requis";
        if (!form.passagers || form.passagers < 1)
            e.passagers = "Min. 1";
        setErrors(e);
        return Object.keys(e).length === 0;
    };
    const handleSubmit = () => {
        setAttempted(true);
        if (!validate())
            return;
        safeSet(SEARCH_KEY, form);
        onSubmit(form);
    };
    const today = new Date().toISOString().split("T")[0];
    const errorCount = Object.keys(errors).length;
    const FIELD_LABELS = { nom: "Nom", prenom: "Prénom", telephone: "Téléphone", depart: "Ville de départ", destination: "Destination", date: "Date", passagers: "Passagers" };
    return (_jsxs("div", { style: { background: TOKENS.bg }, className: "min-h-screen", children: [_jsx(TopBar, { title: "Rechercher un trajet", onBack: onBack }), _jsxs("div", { className: "flex flex-col gap-4 px-5 py-5", children: [attempted && errorCount > 0 && (_jsxs("div", { className: "flex items-start gap-2 rounded-xl px-3.5 py-3", style: { background: "#FBE7E7" }, children: [_jsx(AlertCircle, { size: 16, color: TOKENS.danger, className: "mt-0.5 shrink-0" }), _jsxs("p", { className: "text-[12.5px]", style: { color: TOKENS.danger }, children: ["Merci de corriger : ", Object.keys(errors).map((k) => FIELD_LABELS[k] || k).join(", ")] })] })), _jsxs("div", { className: "grid grid-cols-2 gap-3", children: [_jsx(Field, { icon: User, label: "Pr\u00E9nom", children: _jsx("input", { className: inputBase, style: { borderColor: errors.prenom ? TOKENS.danger : TOKENS.line }, placeholder: "A\u00EFcha", value: form.prenom, onChange: update("prenom") }) }), _jsx(Field, { icon: User, label: "Nom", children: _jsx("input", { className: inputBase, style: { borderColor: errors.nom ? TOKENS.danger : TOKENS.line }, placeholder: "Nz\u00E9", value: form.nom, onChange: update("nom") }) })] }), _jsxs(Field, { icon: Phone, label: "Num\u00E9ro de t\u00E9l\u00E9phone", children: [_jsx("input", { type: "tel", className: inputBase, style: { borderColor: errors.telephone ? TOKENS.danger : TOKENS.line }, placeholder: "+241 06 00 00 00", value: form.telephone, onChange: update("telephone") }), errors.telephone && _jsx("p", { className: "mt-1 text-[12px]", style: { color: TOKENS.danger }, children: errors.telephone })] }), _jsxs(Field, { icon: MapPin, label: "Ville de d\u00E9part", children: [_jsxs("div", { className: "flex gap-2", children: [_jsx("input", { className: inputBase, style: { borderColor: errors.depart ? TOKENS.danger : TOKENS.line }, placeholder: "Libreville", value: form.depart, onChange: update("depart") }), _jsxs("button", { type: "button", onClick: handleGeolocate, className: "flex shrink-0 items-center gap-1.5 rounded-xl px-3 text-[13px] font-semibold active:scale-95", style: { background: TOKENS.primarySoft, color: TOKENS.primary }, children: [geoStatus === "loading" ? _jsx(Loader2, { size: 15, className: "animate-spin" }) : _jsx(Navigation2, { size: 15 }), "Me g\u00E9olocaliser"] })] }), geoStatus === "done-approx" && _jsx("p", { className: "mt-1 text-[12px]", style: { color: TOKENS.inkSoft }, children: "Position estim\u00E9e via votre connexion \u2014 corrigez si besoin." }), geoStatus === "error" && _jsxs("p", { className: "mt-1 flex items-center gap-1 text-[12px]", style: { color: TOKENS.danger }, children: [_jsx(AlertCircle, { size: 12 }), " ", geoError] })] }), _jsx(Field, { icon: MapPin, label: "Destination", children: _jsxs("select", { className: inputBase, style: { borderColor: errors.destination ? TOKENS.danger : TOKENS.line }, value: form.destination, onChange: update("destination"), children: [_jsx("option", { value: "", children: "Choisir une ville" }), DESTINATIONS.map((d) => _jsx("option", { value: d, children: d }, d))] }) }), _jsxs("div", { className: "grid grid-cols-2 gap-3", children: [_jsx(Field, { icon: Calendar, label: "Date du voyage", children: _jsx("input", { type: "date", min: today, className: inputBase, style: { borderColor: errors.date ? TOKENS.danger : TOKENS.line }, value: form.date, onChange: update("date") }) }), _jsx(Field, { icon: Users, label: "Passagers", children: _jsx("input", { type: "number", min: 1, max: 9, className: inputBase, style: { borderColor: errors.passagers ? TOKENS.danger : TOKENS.line }, value: form.passagers, onChange: update("passagers") }) })] }), _jsxs("button", { type: "button", onClick: handleSubmit, className: "mt-3 flex items-center justify-center gap-2 rounded-xl py-4 text-[15px] font-bold text-white active:scale-[0.98]", style: { background: TOKENS.primary }, children: ["Voir les trajets disponibles ", _jsx(ChevronRight, { size: 17 })] })] })] }));
}
function StopsTimeline({ departCity, arrivalCity, stops }) {
    const points = [departCity, ...stops, arrivalCity];
    return (_jsxs("div", { className: "mt-3 flex items-start gap-2.5", children: [_jsx("div", { className: "flex flex-col items-center pt-[3px]", children: points.map((_, i) => (_jsxs(React.Fragment, { children: [i === 0 || i === points.length - 1 ? _jsx(CircleDot, { size: 11, color: TOKENS.primary }) : _jsx(Circle, { size: 7, fill: TOKENS.accent, color: TOKENS.accent }), i < points.length - 1 && _jsx("div", { className: "my-0.5 w-px flex-1", style: { height: 14, background: TOKENS.line } })] }, i))) }), _jsx("div", { className: "flex flex-col gap-[10px] pb-0.5", children: points.map((p, i) => (_jsx("span", { className: "text-[13px] leading-[14px]", style: { color: i === 0 || i === points.length - 1 ? TOKENS.ink : TOKENS.inkSoft, fontWeight: i === 0 || i === points.length - 1 ? 600 : 400 }, children: p }, i))) })] }));
}
function TripCard({ trip, passengers, onSelect }) {
    const notEnoughSeats = trip.seats < passengers;
    return (_jsxs("div", { className: "rounded-2xl p-4", style: { background: TOKENS.card, border: `1px solid ${TOKENS.line}` }, children: [_jsxs("div", { className: "flex items-center justify-between", children: [_jsxs("div", { className: "flex items-center gap-2.5", children: [_jsx("div", { className: "flex h-10 w-10 items-center justify-center rounded-full text-[12px] font-bold text-white", style: { background: trip.company.color }, children: trip.company.initials }), _jsxs("div", { children: [_jsx("p", { className: "text-[14.5px] font-bold", style: { color: TOKENS.ink }, children: trip.company.name }), _jsxs("p", { className: "flex items-center gap-1 text-[12px]", style: { color: TOKENS.inkSoft }, children: [_jsx(Bus, { size: 12 }), " ", trip.seats, " places restantes"] })] })] }), _jsxs("p", { className: "text-[15px] font-black", style: { color: TOKENS.primary }, children: [trip.price.toLocaleString("fr-FR"), " F"] })] }), _jsxs("div", { className: "mt-3 flex items-center gap-3 border-t pt-3", style: { borderColor: TOKENS.line }, children: [_jsxs("div", { children: [_jsxs("p", { className: "flex items-center gap-1 text-[12px]", style: { color: TOKENS.inkSoft }, children: [_jsx(Clock, { size: 12 }), " D\u00E9part"] }), _jsx("p", { className: "text-[16px] font-bold", style: { color: TOKENS.ink }, children: trip.departTime })] }), _jsx("div", { className: "mx-1 h-px flex-1", style: { background: TOKENS.line } }), _jsxs("div", { className: "text-right", children: [_jsxs("p", { className: "flex items-center justify-end gap-1 text-[12px]", style: { color: TOKENS.inkSoft }, children: ["Arriv\u00E9e estim\u00E9e ", _jsx(Clock, { size: 12 })] }), _jsx("p", { className: "text-[16px] font-bold", style: { color: TOKENS.ink }, children: trip.arrivalTime })] })] }), trip.stops.length > 0 && (_jsxs("details", { className: "mt-2", children: [_jsxs("summary", { className: "cursor-pointer list-none text-[12.5px] font-medium", style: { color: TOKENS.navy }, children: [trip.stops.length, " arr\u00EAt", trip.stops.length > 1 ? "s" : "", " \u00B7 voir le trajet"] }), _jsx(StopsTimeline, { departCity: trip.departCity, arrivalCity: trip.arrivalCity, stops: trip.stops })] })), _jsx("button", { onClick: () => onSelect(trip), disabled: notEnoughSeats, className: "mt-3 w-full rounded-xl py-3 text-[14px] font-bold active:scale-[0.98] disabled:opacity-40", style: { background: notEnoughSeats ? TOKENS.line : TOKENS.primary, color: notEnoughSeats ? TOKENS.inkSoft : "#fff" }, children: notEnoughSeats ? "Places insuffisantes" : "Choisir ce trajet" })] }));
}
function ClientTripSelection({ search, onBack, onSelectTrip }) {
    const [trips, setTrips] = useState([]);
    const [loading, setLoading] = useState(true);
    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        const params = `depart_city=ilike.${encodeURIComponent(search.depart.trim())}&arrival_city=ilike.${encodeURIComponent(search.destination.trim())}&travel_date=eq.${search.date}`;
        sbSelect("trips", params).then((rows) => {
            if (!cancelled) {
                setTrips(rows.map(dbTripToApp));
                setLoading(false);
            }
        });
        return () => { cancelled = true; };
    }, [search]);
    return (_jsxs("div", { style: { background: TOKENS.bg }, className: "min-h-screen pb-8", children: [_jsx(TopBar, { title: "Trajets disponibles", onBack: onBack }), _jsx("div", { className: "px-5 pt-4", children: _jsxs("p", { className: "text-[13px]", style: { color: TOKENS.inkSoft }, children: [search.depart, " \u2192 ", search.destination, " \u00B7 ", new Date(search.date).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }), " \u00B7 ", search.passagers, " passager", search.passagers > 1 ? "s" : ""] }) }), _jsxs("div", { className: "mt-4 flex flex-col gap-3 px-5", children: [loading && (_jsxs("p", { className: "flex items-center justify-center gap-2 rounded-xl px-4 py-8 text-center text-[13px]", style: { background: TOKENS.card, border: `1px solid ${TOKENS.line}`, color: TOKENS.inkSoft }, children: [_jsx(Loader2, { size: 15, className: "animate-spin" }), " Recherche des trajets\u2026"] })), !loading && trips.length === 0 && (_jsx("p", { className: "rounded-xl px-4 py-8 text-center text-[13px]", style: { background: TOKENS.card, border: `1px solid ${TOKENS.line}`, color: TOKENS.inkSoft }, children: "Aucun trajet disponible pour l'instant. Revenez un peu plus tard, ou proposez \u00E0 un transporteur de rejoindre la plateforme." })), !loading && trips.map((t) => _jsx(TripCard, { trip: t, passengers: Number(search.passagers), onSelect: onSelectTrip }, t.id))] })] }));
}
/* ---------- Page 3 : paiement & transparence financière ---------- */
function ClientPayment({ trip, search, onBack, onPay }) {
    const passengers = Number(search.passagers);
    const subtotal = trip.price * passengers;
    const fee = computePlatformFee(passengers);
    const total = subtotal + fee;
    const [method, setMethod] = useState(null);
    const [pin, setPin] = useState("");
    const [processing, setProcessing] = useState(false);
    const [error, setError] = useState("");
    const handleSubmit = () => {
        if (!method) {
            setError("Choisissez un mode de paiement.");
            return;
        }
        if (pin.trim().length < 4) {
            setError("Saisissez votre code PIN (4 chiffres minimum).");
            return;
        }
        setError("");
        setProcessing(true);
        setTimeout(async () => {
            const ok = await onPay({ method, subtotal, fee, total });
            if (ok === false) {
                setProcessing(false);
                setError("Ce trajet vient de se remplir — retournez à la liste pour en choisir un autre.");
            }
        }, 1200);
    };
    return (_jsxs("div", { style: { background: TOKENS.bg }, className: "min-h-screen pb-8", children: [_jsx(TopBar, { title: "Paiement", onBack: processing ? undefined : onBack }), _jsxs("div", { className: "flex flex-col gap-4 px-5 py-5", children: [_jsxs("div", { className: "rounded-2xl p-4", style: { background: TOKENS.card, border: `1px solid ${TOKENS.line}` }, children: [_jsxs("p", { className: "mb-2 flex items-center gap-1.5 text-[13px] font-semibold", style: { color: TOKENS.inkSoft }, children: [_jsx(Wallet, { size: 14 }), " D\u00E9tail du paiement"] }), _jsxs("div", { className: "flex flex-col gap-2 text-[13.5px]", children: [_jsxs("div", { className: "flex items-center justify-between", children: [_jsx("span", { style: { color: TOKENS.inkSoft }, children: "Prix du billet (pour 1 personne)" }), _jsxs("span", { style: { color: TOKENS.ink }, children: [trip.price.toLocaleString("fr-FR"), " F"] })] }), _jsxs("div", { className: "flex items-center justify-between", children: [_jsx("span", { style: { color: TOKENS.inkSoft }, children: "Nombre de passagers" }), _jsxs("span", { style: { color: TOKENS.ink }, children: ["\u00D7 ", passengers] })] }), _jsxs("div", { className: "flex items-center justify-between", children: [_jsx("span", { style: { color: TOKENS.inkSoft }, children: "Frais d'utilisation Easytransport" }), _jsxs("span", { style: { color: TOKENS.ink }, children: [fee.toLocaleString("fr-FR"), " F"] })] }), _jsxs("div", { className: "mt-1 flex items-center justify-between border-t pt-2", style: { borderColor: TOKENS.line }, children: [_jsx("span", { className: "font-bold", style: { color: TOKENS.ink }, children: "Total \u00E0 payer" }), _jsxs("span", { className: "text-[17px] font-black", style: { color: TOKENS.primary }, children: [total.toLocaleString("fr-FR"), " F"] })] })] })] }), _jsxs("div", { children: [_jsx("p", { className: "mb-2 text-[13px] font-medium", style: { color: TOKENS.inkSoft }, children: "Mode de paiement" }), _jsx("div", { className: "grid grid-cols-2 gap-3", children: PAYMENT_METHODS.map((m) => (_jsxs("button", { type: "button", onClick: () => setMethod(m.id), disabled: processing, className: "flex flex-col items-start gap-2 rounded-2xl p-4 text-left active:scale-[0.98]", style: {
                                        background: method === m.id ? TOKENS.primarySoft : TOKENS.card,
                                        border: `1.5px solid ${method === m.id ? TOKENS.primary : TOKENS.line}`,
                                    }, children: [_jsx("div", { className: "flex h-9 w-9 items-center justify-center rounded-full", style: { background: m.color + "1A" }, children: _jsx(Smartphone, { size: 16, color: m.color }) }), _jsx("span", { className: "text-[13.5px] font-semibold", style: { color: TOKENS.ink }, children: m.name })] }, m.id))) })] }), _jsx(Field, { icon: Lock, label: "Code PIN de paiement", children: _jsx("input", { type: "password", inputMode: "numeric", maxLength: 6, className: inputBase, style: { borderColor: TOKENS.line }, placeholder: "\u2022\u2022\u2022\u2022", value: pin, onChange: (e) => setPin(e.target.value), disabled: processing }) }), error && _jsx("p", { className: "text-[12px]", style: { color: TOKENS.danger }, children: error }), _jsx("button", { type: "button", onClick: handleSubmit, disabled: processing, className: "mt-1 flex items-center justify-center gap-2 rounded-xl py-4 text-[15px] font-bold text-white active:scale-[0.98] disabled:opacity-70", style: { background: TOKENS.primary }, children: processing ? (_jsxs(_Fragment, { children: [_jsx(Loader2, { size: 17, className: "animate-spin" }), " Traitement du paiement\u2026"] })) : (_jsxs(_Fragment, { children: ["Confirmer le paiement ", _jsx(Check, { size: 17 })] })) })] })] }));
}
/* ---------- Page 4 : ticket numérique ---------- */
function CancelModal({ refundAmount, onClose, onConfirm }) {
    return (_jsx("div", { className: "fixed inset-0 z-20 flex items-end justify-center bg-black/40 px-4 pb-4 sm:items-center", children: _jsxs("div", { className: "w-full max-w-sm rounded-2xl p-5", style: { background: TOKENS.card }, children: [_jsxs("div", { className: "flex items-start justify-between", children: [_jsx("div", { className: "flex h-10 w-10 items-center justify-center rounded-full", style: { background: TOKENS.accentSoft }, children: _jsx(AlertTriangle, { size: 18, color: "#8A5A00" }) }), _jsx("button", { onClick: onClose, "aria-label": "Fermer", className: "flex h-8 w-8 items-center justify-center rounded-full", style: { background: TOKENS.bg }, children: _jsx(X, { size: 15, color: TOKENS.inkSoft }) })] }), _jsx("p", { className: "mt-3 text-[15px] font-bold", style: { color: TOKENS.ink }, children: "Annuler cette r\u00E9servation ?" }), _jsxs("p", { className: "mt-1 text-[13px]", style: { color: TOKENS.inkSoft }, children: ["Vous serez rembours\u00E9 \u00E0 hauteur de ", _jsx("strong", { style: { color: TOKENS.ink }, children: "90 % du prix du billet" }), ", soit ", refundAmount.toLocaleString("fr-FR"), " F. Les frais d'utilisation de la plateforme ne sont pas remboursables."] }), _jsxs("div", { className: "mt-4 flex gap-3", children: [_jsx("button", { onClick: onClose, className: "flex-1 rounded-xl py-3 text-[13.5px] font-semibold", style: { background: TOKENS.bg, color: TOKENS.ink, border: `1px solid ${TOKENS.line}` }, children: "Garder mon billet" }), _jsx("button", { onClick: onConfirm, className: "flex-1 rounded-xl py-3 text-[13.5px] font-bold text-white", style: { background: TOKENS.danger }, children: "Confirmer l'annulation" })] })] }) }));
}
function QrPlaceholder({ code }) {
    // Motif déterministe (basé sur le code personnel) simulant l'emplacement visuel d'un QR code.
    let seed = 0;
    for (let i = 0; i < code.length; i++)
        seed = (seed * 31 + code.charCodeAt(i)) % 997;
    const cells = Array.from({ length: 64 }, (_, i) => {
        seed = (seed * 1103515245 + 12345) % 2147483648;
        return seed % 2 === 0;
    });
    return (_jsx("div", { className: "grid grid-cols-8 gap-[2px] rounded-lg bg-white p-2", style: { border: `1px solid ${TOKENS.line}`, width: 96, height: 96 }, children: cells.map((on, i) => (_jsx("div", { style: { background: on ? TOKENS.ink : "transparent" } }, i))) }));
}
function ClientTicket({ reservation: initialReservation, trip, search, onHome }) {
    const [reservation, setReservation] = useState(initialReservation);
    const [now, setNow] = useState(Date.now());
    const [showCancelModal, setShowCancelModal] = useState(false);
    useEffect(() => {
        const id = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(id);
    }, []);
    const deadline = reservation.createdAt + CANCELLATION_WINDOW_MS;
    const remaining = deadline - now;
    const cancellable = remaining > 0 && reservation.status === "confirmed";
    const [cancelError, setCancelError] = useState("");
    const handleConfirmCancel = async () => {
        const result = await sbRpc("cancel_reservation", { p_id: reservation.id });
        const row = Array.isArray(result) ? result[0] : result;
        if (!row || !row.ok) {
            setShowCancelModal(false);
            setCancelError((row && row.message) || "Impossible d'annuler ce billet pour le moment.");
            return;
        }
        const updated = { ...reservation, status: "cancelled", refundAmount: row.refund_amount, cancelledAt: Date.now() };
        const lastTicket = safeGet(LAST_TICKET_KEY, null);
        if (lastTicket && lastTicket.reservation.id === updated.id)
            safeSet(LAST_TICKET_KEY, { ...lastTicket, reservation: updated });
        setReservation(updated);
        setShowCancelModal(false);
    };
    return (_jsxs("div", { style: { background: TOKENS.bg }, className: "min-h-screen pb-10", children: [_jsx(TopBar, { title: "Votre billet" }), _jsxs("div", { className: "px-5 py-5", children: [_jsxs("div", { className: "flex items-center gap-2 rounded-xl px-3.5 py-2.5", style: { background: reservation.status === "cancelled" ? TOKENS.accentSoft : TOKENS.primarySoft }, children: [reservation.status === "cancelled" ? _jsx(AlertTriangle, { size: 16, color: "#8A5A00" }) : _jsx(Check, { size: 16, color: TOKENS.primary }), _jsx("p", { className: "text-[13px] font-semibold", style: { color: reservation.status === "cancelled" ? "#8A5A00" : TOKENS.primary }, children: reservation.status === "cancelled" ? "Réservation annulée" : reservation.status === "validated" ? "Billet validé à l'embarquement" : "Réservation confirmée" })] }), _jsxs("div", { className: "mt-4 overflow-hidden rounded-2xl", style: { background: TOKENS.card, border: `1px solid ${TOKENS.line}`, opacity: reservation.status === "cancelled" ? 0.6 : 1 }, children: [_jsxs("div", { className: "flex items-center justify-between gap-4 p-5", style: { background: TOKENS.primary }, children: [_jsxs("div", { children: [_jsx("p", { className: "text-[12px] text-white/70", children: "Code personnel" }), _jsx("p", { className: "mt-1 text-[22px] font-black tracking-wider text-white", children: reservation.personalCode })] }), _jsx(QrPlaceholder, { code: reservation.personalCode })] }), _jsxs("div", { className: "flex flex-col gap-3 p-5", children: [_jsxs("div", { className: "flex items-center justify-between", children: [_jsxs("div", { children: [_jsx("p", { className: "text-[12px]", style: { color: TOKENS.inkSoft }, children: "D\u00E9part" }), _jsxs("p", { className: "text-[15px] font-bold", style: { color: TOKENS.ink }, children: [trip.departCity, " \u00B7 ", trip.departTime] })] }), _jsx(TicketIcon, { size: 20, color: TOKENS.line }), _jsxs("div", { className: "text-right", children: [_jsx("p", { className: "text-[12px]", style: { color: TOKENS.inkSoft }, children: "Arriv\u00E9e" }), _jsxs("p", { className: "text-[15px] font-bold", style: { color: TOKENS.ink }, children: [trip.arrivalCity, " \u00B7 ", trip.arrivalTime] })] })] }), _jsxs("div", { className: "border-t pt-3", style: { borderColor: TOKENS.line }, children: [_jsxs("p", { className: "text-[13px]", style: { color: TOKENS.ink }, children: [search.prenom, " ", search.nom, " \u00B7 ", search.telephone] }), _jsxs("p", { className: "text-[12.5px]", style: { color: TOKENS.inkSoft }, children: [search.passagers, " passager", Number(search.passagers) > 1 ? "s" : "", " \u00B7 ", new Date(search.date).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }), " \u00B7 ", trip.company.name] })] }), _jsxs("div", { className: "flex items-center justify-between border-t pt-3", style: { borderColor: TOKENS.line }, children: [_jsx("span", { className: "text-[13px]", style: { color: TOKENS.inkSoft }, children: "Prix du billet" }), _jsxs("span", { className: "text-[16px] font-black", style: { color: TOKENS.ink }, children: [reservation.baseTotal.toLocaleString("fr-FR"), " F"] })] })] })] }), reservation.status === "cancelled" ? (_jsx("div", { className: "mt-4 rounded-xl px-4 py-3", style: { background: TOKENS.accentSoft }, children: _jsxs("p", { className: "text-[13px] font-semibold", style: { color: "#8A5A00" }, children: ["Remboursement : ", reservation.refundAmount.toLocaleString("fr-FR"), " F (90 % du prix du billet)"] }) })) : reservation.status === "validated" ? (_jsxs("div", { className: "mt-4 flex items-center gap-2 rounded-xl px-4 py-3", style: { background: TOKENS.primarySoft }, children: [_jsx(Check, { size: 15, color: TOKENS.primary }), _jsx("p", { className: "text-[13px] font-semibold", style: { color: TOKENS.primary }, children: "Embarquement effectu\u00E9 \u2014 bon voyage !" })] })) : (_jsxs("div", { className: "mt-5 rounded-2xl p-4", style: { background: TOKENS.card, border: `1px solid ${TOKENS.line}` }, children: [_jsxs("p", { className: "flex items-center gap-1.5 text-[12.5px] font-medium", style: { color: TOKENS.inkSoft }, children: [_jsx(Timer, { size: 13 }), " ", cancellable ? "Temps restant pour annuler" : "Délai d'annulation dépassé"] }), _jsx("p", { className: "mt-1 text-[22px] font-black tabular-nums", style: { color: cancellable ? TOKENS.ink : TOKENS.inkSoft }, children: formatCountdown(Math.max(0, remaining)) }), _jsx("button", { onClick: () => cancellable && setShowCancelModal(true), disabled: !cancellable, className: "mt-3 w-full rounded-xl py-3 text-[14px] font-bold active:scale-[0.98] disabled:opacity-50", style: { background: cancellable ? "#FBE7E7" : TOKENS.line, color: cancellable ? TOKENS.danger : TOKENS.inkSoft }, children: cancellable ? "Annuler la réservation" : "Annulation impossible" }), !cancellable && (_jsx("p", { className: "mt-2 text-[12px]", style: { color: TOKENS.inkSoft }, children: "Le d\u00E9lai de 2 heures est d\u00E9pass\u00E9 \u2014 ce billet n'est plus annulable et le montant n'est pas rembours\u00E9." })), cancelError && _jsx("p", { className: "mt-2 text-[12px]", style: { color: TOKENS.danger }, children: cancelError })] })), _jsx("button", { onClick: onHome, className: "mt-5 w-full rounded-xl py-3 text-[14px] font-semibold", style: { color: TOKENS.inkSoft }, children: "Retour \u00E0 l'accueil" })] }), showCancelModal && (_jsx(CancelModal, { refundAmount: Math.round(reservation.baseTotal * 0.9), onClose: () => setShowCancelModal(false), onConfirm: handleConfirmCancel }))] }));
}
/* ============================================================
   ESPACE TRANSPORTEUR
   ============================================================ */
/* ---------- Connexion ---------- */
function TransporteurLogin({ onBack, onGoSignup, onLoginSuccess }) {
    const [identifiant, setIdentifiant] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const handleSubmit = async () => {
        if (!identifiant.trim() || !password.trim()) {
            setError("Renseignez votre identifiant et votre mot de passe.");
            return;
        }
        setSubmitting(true);
        setError("");
        const row = unwrapOne(await sbRpc("login_transporteur", { p_phone: identifiant.trim(), p_password: password }));
        if (!row || !row.id) {
            setSubmitting(false);
            setError("Identifiants incorrects.");
            return;
        }
        const routes = await fetchRoutesForTransporteur(row.id);
        const profile = dbTransporteurToApp(row, routes);
        setSubmitting(false);
        safeSet(CURRENT_TRANSPORTEUR_KEY, profile);
        onLoginSuccess(profile);
    };
    return (_jsxs("div", { style: { background: TOKENS.bg }, className: "min-h-screen", children: [_jsx(TopBar, { title: "Connexion transporteur", onBack: onBack }), _jsxs("div", { className: "flex flex-col gap-4 px-5 py-6", children: [_jsx(Field, { icon: Phone, label: "Num\u00E9ro de t\u00E9l\u00E9phone ou email", children: _jsx("input", { className: inputBase, style: { borderColor: TOKENS.line }, placeholder: "+241 06 00 00 00", value: identifiant, onChange: (e) => setIdentifiant(e.target.value) }) }), _jsx(Field, { icon: Lock, label: "Mot de passe", children: _jsx("input", { type: "password", className: inputBase, style: { borderColor: TOKENS.line }, placeholder: "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022", value: password, onChange: (e) => setPassword(e.target.value) }) }), error && _jsx("p", { className: "text-[12px]", style: { color: TOKENS.danger }, children: error }), _jsx("button", { type: "button", onClick: handleSubmit, disabled: submitting, className: "mt-1 flex items-center justify-center gap-2 rounded-xl py-4 text-[15px] font-bold text-white active:scale-[0.98] disabled:opacity-70", style: { background: TOKENS.primary }, children: submitting ? _jsx(Loader2, { size: 17, className: "animate-spin" }) : _jsxs(_Fragment, { children: ["Se connecter ", _jsx(ChevronRight, { size: 17 })] }) }), _jsxs("button", { type: "button", onClick: onGoSignup, className: "mx-auto mt-2 flex items-center gap-1.5 text-[13px] font-semibold", style: { color: TOKENS.navy }, children: [_jsx(UserPlus, { size: 15 }), " Cr\u00E9er un compte d'entreprise"] })] })] }));
}
/* ---------- Inscription ---------- */
function TransporteurSignup({ onBack, onGoLogin, onSignupSuccess }) {
    const [managerFirstName, setManagerFirstName] = useState("");
    const [managerLastName, setManagerLastName] = useState("");
    const [phone, setPhone] = useState("");
    const [companyName, setCompanyName] = useState("");
    const [logo, setLogo] = useState(null);
    const [routes, setRoutes] = useState([]);
    const [routeDepart, setRouteDepart] = useState("");
    const [routeArrival, setRouteArrival] = useState("");
    const [routePrice, setRoutePrice] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const fileInputRef = useRef(null);
    const handleLogoChange = (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file)
            return;
        const reader = new FileReader();
        reader.onload = () => setLogo(reader.result);
        reader.onerror = () => setError("Impossible de lire cette image — réessayez avec une autre photo.");
        reader.readAsDataURL(file);
    };
    const addRoute = () => {
        if (!routeDepart.trim() || !routeArrival.trim() || !routePrice)
            return;
        const estimate = estimateRoute(routeDepart, routeArrival);
        setRoutes((r) => [...r, {
                id: "route-" + Date.now(),
                departCity: routeDepart.trim(),
                arrivalCity: routeArrival.trim(),
                price: Number(routePrice),
                distanceKm: estimate ? estimate.distanceKm : null,
                durationMinutes: estimate ? estimate.durationMinutes : null,
            }]);
        setRouteDepart("");
        setRouteArrival("");
        setRoutePrice("");
    };
    const removeRoute = (id) => setRoutes((r) => r.filter((x) => x.id !== id));
    const handleSubmit = async () => {
        if (!managerFirstName.trim() || !managerLastName.trim() || !phone.trim() || !companyName.trim() || !password.trim()) {
            setError("Merci de compléter toutes les informations obligatoires.");
            return;
        }
        if (routes.length === 0) {
            setError("Ajoutez au moins une ligne régulière à votre catalogue.");
            return;
        }
        setSubmitting(true);
        setError("");
        const created = unwrapOne(await sbRpc("signup_transporteur", {
            p_name: companyName.trim(),
            p_phone: phone.trim(),
            p_password: password,
            p_manager_first_name: managerFirstName.trim(),
            p_manager_last_name: managerLastName.trim(),
            p_logo: logo,
            p_color: COMPANY_COLORS[Math.floor(Math.random() * COMPANY_COLORS.length)],
            p_initials: makeInitials(companyName),
        }));
        if (!created || created.code) {
            setSubmitting(false);
            setError(created && created.message === "PHONE_TAKEN" ? "Ce numéro est déjà associé à un compte — connectez-vous plutôt." : "Une erreur est survenue — vérifiez votre connexion et réessayez.");
            return;
        }
        const insertedRoutes = await Promise.all(routes.map((r) => sbRpc("create_route", {
            p_transporter_id: created.id,
            p_depart_city: r.departCity,
            p_arrival_city: r.arrivalCity,
            p_price: r.price,
            p_distance_km: r.distanceKm,
            p_duration_minutes: r.durationMinutes,
        }).then(unwrapOne)));
        setSubmitting(false);
        const profile = dbTransporteurToApp(created, insertedRoutes.filter(Boolean));
        safeSet(CURRENT_TRANSPORTEUR_KEY, profile);
        onSignupSuccess(profile);
    };
    return (_jsxs("div", { style: { background: TOKENS.bg }, className: "min-h-screen pb-10", children: [_jsx(TopBar, { title: "Cr\u00E9er un compte d'entreprise", onBack: onBack }), _jsxs("div", { className: "flex flex-col gap-5 px-5 py-5", children: [_jsxs("div", { children: [_jsx("p", { className: "mb-2 text-[13px] font-semibold", style: { color: TOKENS.inkSoft }, children: "Gestionnaire" }), _jsxs("div", { className: "grid grid-cols-2 gap-3", children: [_jsx(Field, { icon: User, label: "Pr\u00E9nom", children: _jsx("input", { className: inputBase, style: { borderColor: TOKENS.line }, value: managerFirstName, onChange: (e) => setManagerFirstName(e.target.value) }) }), _jsx(Field, { icon: User, label: "Nom", children: _jsx("input", { className: inputBase, style: { borderColor: TOKENS.line }, value: managerLastName, onChange: (e) => setManagerLastName(e.target.value) }) })] }), _jsx("div", { className: "mt-3", children: _jsx(Field, { icon: Phone, label: "Num\u00E9ro de t\u00E9l\u00E9phone", children: _jsx("input", { className: inputBase, style: { borderColor: TOKENS.line }, placeholder: "+241 06 00 00 00", value: phone, onChange: (e) => setPhone(e.target.value) }) }) })] }), _jsxs("div", { children: [_jsx("p", { className: "mb-2 text-[13px] font-semibold", style: { color: TOKENS.inkSoft }, children: "Entreprise" }), _jsx(Field, { icon: Building2, label: "Nom de la soci\u00E9t\u00E9", children: _jsx("input", { className: inputBase, style: { borderColor: TOKENS.line }, placeholder: "Gabon Express", value: companyName, onChange: (e) => setCompanyName(e.target.value) }) }), _jsxs("div", { className: "mt-3 flex items-center gap-3", children: [_jsx("button", { type: "button", onClick: () => fileInputRef.current && fileInputRef.current.click(), className: "flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full active:scale-95", style: { background: TOKENS.primarySoft, border: `1px dashed ${TOKENS.line}` }, "aria-label": "Importer le logo", children: logo ? _jsx("img", { src: logo, alt: "Logo", className: "h-full w-full object-cover" }) : _jsx(ImagePlus, { size: 18, color: TOKENS.primary }) }), _jsx("button", { type: "button", onClick: () => fileInputRef.current && fileInputRef.current.click(), className: "text-[13px] font-semibold", style: { color: TOKENS.navy }, children: "Importer le logo" }), _jsx("input", { ref: fileInputRef, type: "file", accept: "image/*", onChange: handleLogoChange, style: { position: "absolute", width: 1, height: 1, padding: 0, margin: -1, overflow: "hidden", clip: "rect(0,0,0,0)", border: 0 } })] })] }), _jsxs("div", { children: [_jsx("p", { className: "mb-2 text-[13px] font-semibold", style: { color: TOKENS.inkSoft }, children: "Catalogue de lignes r\u00E9guli\u00E8res" }), _jsxs("div", { className: "flex flex-col gap-2 rounded-2xl p-3", style: { background: TOKENS.card, border: `1px solid ${TOKENS.line}` }, children: [_jsxs("div", { className: "grid grid-cols-2 gap-2", children: [_jsx("input", { className: inputBase, style: { borderColor: TOKENS.line }, placeholder: "Ville de d\u00E9part", value: routeDepart, onChange: (e) => setRouteDepart(e.target.value) }), _jsx("input", { className: inputBase, style: { borderColor: TOKENS.line }, placeholder: "Destination", value: routeArrival, onChange: (e) => setRouteArrival(e.target.value) })] }), (() => {
                                        const preview = estimateRoute(routeDepart, routeArrival);
                                        return preview ? (_jsxs("p", { className: "flex items-center gap-1.5 px-1 text-[12px]", style: { color: TOKENS.primary }, children: [_jsx(Navigation2, { size: 12 }), " \u2248 ", preview.distanceKm, " km \u00B7 environ ", formatDuration(preview.durationMinutes), " de route"] })) : null;
                                    })(), _jsxs("div", { className: "flex gap-2", children: [_jsx("input", { type: "number", min: 0, className: inputBase, style: { borderColor: TOKENS.line }, placeholder: "Prix par passager (FCFA)", value: routePrice, onChange: (e) => setRoutePrice(e.target.value) }), _jsx("button", { type: "button", onClick: addRoute, className: "flex shrink-0 items-center justify-center rounded-xl px-3.5", style: { background: TOKENS.primarySoft, color: TOKENS.primary }, "aria-label": "Ajouter la ligne", children: _jsx(Plus, { size: 17 }) })] }), routes.length > 0 && (_jsx("div", { className: "mt-1 flex flex-col gap-1.5", children: routes.map((r) => (_jsxs("div", { className: "flex items-center justify-between rounded-lg px-3 py-2", style: { background: TOKENS.bg }, children: [_jsxs("span", { className: "text-[13px] font-medium", style: { color: TOKENS.ink }, children: [r.departCity, " \u2192 ", r.arrivalCity, " \u00B7 ", r.price.toLocaleString("fr-FR"), " F", r.distanceKm && _jsxs("span", { style: { color: TOKENS.inkSoft }, children: [" \u00B7 \u2248", r.distanceKm, " km \u00B7 ", formatDuration(r.durationMinutes)] })] }), _jsx("button", { type: "button", onClick: () => removeRoute(r.id), "aria-label": "Retirer", children: _jsx(Trash2, { size: 14, color: TOKENS.inkSoft }) })] }, r.id))) })), routes.length === 0 && _jsx("p", { className: "px-1 text-[12px]", style: { color: TOKENS.inkSoft }, children: "Ex : Libreville - Oyem, Port-Gentil - Lambar\u00E9n\u00E9\u2026" })] })] }), _jsx(Field, { icon: Lock, label: "Mot de passe", children: _jsx("input", { type: "password", className: inputBase, style: { borderColor: TOKENS.line }, placeholder: "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022", value: password, onChange: (e) => setPassword(e.target.value) }) }), error && _jsx("p", { className: "text-[12px]", style: { color: TOKENS.danger }, children: error }), _jsx("button", { type: "button", onClick: handleSubmit, disabled: submitting, className: "mt-1 flex items-center justify-center gap-2 rounded-xl py-4 text-[15px] font-bold text-white active:scale-[0.98] disabled:opacity-70", style: { background: TOKENS.primary }, children: submitting ? (_jsxs(_Fragment, { children: [_jsx(Loader2, { size: 17, className: "animate-spin" }), " Cr\u00E9ation du compte\u2026"] })) : (_jsxs(_Fragment, { children: ["Finaliser l'inscription ", _jsx(Check, { size: 17 })] })) }), _jsx("button", { type: "button", onClick: onGoLogin, className: "mx-auto text-[13px] font-semibold", style: { color: TOKENS.navy }, children: "D\u00E9j\u00E0 un compte ? Se connecter" })] })] }));
}
/* ---------- Module de validation des billets ---------- */
function TicketValidation({ transporteur, onValidated }) {
    const [code, setCode] = useState("");
    const [message, setMessage] = useState(null); // { ok: bool, text }
    const [submitting, setSubmitting] = useState(false);
    const handleValidate = async () => {
        const clean = code.trim().toUpperCase();
        if (!clean)
            return;
        setSubmitting(true);
        setMessage(null);
        const result = await sbRpc("validate_ticket_by_code", { p_personal_code: clean, p_transporter_id: transporteur.id });
        const row = Array.isArray(result) ? result[0] : result;
        setSubmitting(false);
        if (!row || !row.ok) {
            setMessage({ ok: false, text: (row && row.message) || "Une erreur est survenue." });
            return;
        }
        const lastTicket = safeGet(LAST_TICKET_KEY, null);
        if (lastTicket && lastTicket.reservation.personalCode === clean) {
            safeSet(LAST_TICKET_KEY, { ...lastTicket, reservation: { ...lastTicket.reservation, status: "validated" } });
        }
        setMessage({ ok: true, text: `Billet de ${row.passenger_name} validé (${row.seats} place${row.seats > 1 ? "s" : ""}).` });
        setCode("");
        onValidated();
    };
    return (_jsxs("div", { className: "rounded-2xl p-4", style: { background: TOKENS.card, border: `1px solid ${TOKENS.line}`, boxShadow: "0 1px 2px rgba(23,35,31,0.04)" }, children: [_jsxs("p", { className: "mb-2 flex items-center gap-1.5 text-[13.5px] font-bold", style: { color: TOKENS.ink }, children: [_jsx(ClipboardCheck, { size: 16, color: TOKENS.primary }), " Valider un billet \u00E0 l'embarquement"] }), _jsxs("div", { className: "flex gap-2", children: [_jsx("input", { className: "w-full rounded-xl border bg-white px-3.5 py-3 text-[15px] uppercase tracking-wider outline-none", style: { borderColor: TOKENS.line }, placeholder: "Ex : KOME1234", value: code, onChange: (e) => { setCode(e.target.value); setMessage(null); } }), _jsx("button", { type: "button", onClick: handleValidate, disabled: submitting, className: "shrink-0 rounded-xl px-4 text-[13.5px] font-bold text-white disabled:opacity-70", style: { background: TOKENS.primary }, children: submitting ? _jsx(Loader2, { size: 16, className: "animate-spin" }) : "Valider" })] }), message && (_jsxs("p", { className: "mt-2 flex items-center gap-1.5 text-[12.5px] font-medium", style: { color: message.ok ? TOKENS.primary : TOKENS.danger }, children: [message.ok ? _jsx(CheckCircle2, { size: 14 }) : _jsx(XCircle, { size: 14 }), " ", message.text] }))] }));
}
/* ---------- Fenêtre d'ajout rapide de voyage ---------- */
function QuickAddTripModal({ transporteur, defaultRouteId, onClose, onCreated }) {
    const [routeId, setRouteId] = useState(defaultRouteId || transporteur.routes[0]?.id || "");
    const [date, setDate] = useState(todayStr());
    const [capacity, setCapacity] = useState("");
    const [departTime, setDepartTime] = useState("");
    const [arrivalTime, setArrivalTime] = useState("");
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const selectedRoute = transporteur.routes.find((r) => r.id === routeId);
    const routeEstimate = selectedRoute
        ? (selectedRoute.durationMinutes ? { distanceKm: selectedRoute.distanceKm, durationMinutes: selectedRoute.durationMinutes } : estimateRoute(selectedRoute.departCity, selectedRoute.arrivalCity))
        : null;
    useEffect(() => {
        if (departTime && routeEstimate)
            setArrivalTime(addMinutesToTime(departTime, routeEstimate.durationMinutes));
    }, [routeId, departTime]); // eslint-disable-line react-hooks/exhaustive-deps
    const handleSubmit = async () => {
        const route = transporteur.routes.find((r) => r.id === routeId);
        if (!route) {
            setError("Sélectionnez une ligne.");
            return;
        }
        if (!date || !capacity || !departTime || !arrivalTime) {
            setError("Complétez les 4 champs.");
            return;
        }
        setSubmitting(true);
        const trip = {
            transporterId: transporteur.id,
            company: { name: transporteur.name, initials: transporteur.initials, color: transporteur.color },
            departCity: route.departCity,
            arrivalCity: route.arrivalCity,
            date,
            departTime,
            arrivalTime,
            stops: [],
            price: route.price,
            seats: Number(capacity),
            capacitySeats: Number(capacity),
        };
        await sbRpc("create_trip", {
            p_transporter_id: trip.transporterId,
            p_company_name: trip.company.name,
            p_company_initials: trip.company.initials,
            p_company_color: trip.company.color,
            p_depart_city: trip.departCity,
            p_arrival_city: trip.arrivalCity,
            p_travel_date: trip.date,
            p_depart_time: trip.departTime,
            p_arrival_time: trip.arrivalTime,
            p_price: trip.price,
            p_seats: trip.seats,
            p_capacity_seats: trip.capacitySeats,
        });
        setSubmitting(false);
        onCreated();
    };
    return (_jsx("div", { className: "fixed inset-0 z-20 flex items-end justify-center bg-black/40 px-4 pb-4 sm:items-center", children: _jsxs("div", { className: "w-full max-w-sm rounded-2xl p-5", style: { background: TOKENS.card }, children: [_jsxs("div", { className: "flex items-center justify-between", children: [_jsx("p", { className: "text-[15px] font-bold", style: { color: TOKENS.ink }, children: "Rajouter un voyage" }), _jsx("button", { onClick: onClose, "aria-label": "Fermer", className: "flex h-8 w-8 items-center justify-center rounded-full", style: { background: TOKENS.bg }, children: _jsx(X, { size: 15, color: TOKENS.inkSoft }) })] }), _jsxs("div", { className: "mt-4 flex flex-col gap-3", children: [_jsx(Field, { icon: Bus, label: "Ligne", children: _jsx("select", { className: inputBase, style: { borderColor: TOKENS.line }, value: routeId, onChange: (e) => setRouteId(e.target.value), children: transporteur.routes.map((r) => (_jsxs("option", { value: r.id, children: [r.departCity, " \u2192 ", r.arrivalCity, " \u00B7 ", r.price.toLocaleString("fr-FR"), " F"] }, r.id))) }) }), routeEstimate && (_jsxs("p", { className: "flex items-center gap-1.5 px-1 text-[12px]", style: { color: TOKENS.primary }, children: [_jsx(Navigation2, { size: 12 }), " \u2248 ", routeEstimate.distanceKm, " km \u00B7 environ ", formatDuration(routeEstimate.durationMinutes), " de route \u2014 l'heure d'arriv\u00E9e se calcule automatiquement"] })), _jsx(Field, { icon: Calendar, label: "Date du voyage", children: _jsx("input", { type: "date", className: inputBase, style: { borderColor: TOKENS.line }, value: date, onChange: (e) => setDate(e.target.value) }) }), _jsxs("div", { className: "grid grid-cols-2 gap-3", children: [_jsx(Field, { icon: Clock, label: "Heure de d\u00E9part", children: _jsx("input", { type: "time", className: inputBase, style: { borderColor: TOKENS.line }, value: departTime, onChange: (e) => setDepartTime(e.target.value) }) }), _jsx(Field, { icon: Clock, label: "Arriv\u00E9e estim\u00E9e", children: _jsx("input", { type: "time", className: inputBase, style: { borderColor: TOKENS.line }, value: arrivalTime, onChange: (e) => setArrivalTime(e.target.value) }) })] }), _jsx(Field, { icon: Users, label: "Places disponibles (capacit\u00E9 du bus)", children: _jsx("input", { type: "number", min: 1, className: inputBase, style: { borderColor: TOKENS.line }, value: capacity, onChange: (e) => setCapacity(e.target.value) }) }), error && _jsx("p", { className: "text-[12px]", style: { color: TOKENS.danger }, children: error }), _jsx("button", { type: "button", onClick: handleSubmit, disabled: submitting, className: "mt-1 flex items-center justify-center gap-2 rounded-xl py-3.5 text-[14px] font-bold text-white disabled:opacity-70", style: { background: TOKENS.primary }, children: submitting ? _jsx(Loader2, { size: 16, className: "animate-spin" }) : _jsxs(_Fragment, { children: ["Publier ce voyage ", _jsx(Check, { size: 16 })] }) })] })] }) }));
}
/* ---------- Tableau de bord ---------- */
const STATUS_LABEL = { confirmed: "Réservé", validated: "Validé", cancelled: "Annulé" };
const STATUS_COLOR = { confirmed: TOKENS.navy, validated: TOKENS.primary, cancelled: TOKENS.danger };
function TripRow({ t, reservations, expanded, onToggle, muted }) {
    const occupied = t.capacitySeats - t.seats;
    const fillRatio = t.capacitySeats ? occupied / t.capacitySeats : 0;
    const passengers = reservations.filter((r) => r.tripId === t.id);
    return (_jsxs("div", { className: "rounded-2xl p-4", style: { background: TOKENS.card, border: `1px solid ${TOKENS.line}`, opacity: muted ? 0.85 : 1 }, children: [_jsxs("button", { className: "flex w-full items-center justify-between text-left", onClick: onToggle, children: [_jsxs("div", { children: [_jsxs("p", { className: "text-[14px] font-bold", style: { color: TOKENS.ink }, children: [t.departCity, " \u2192 ", t.arrivalCity] }), _jsxs("p", { className: "text-[12px]", style: { color: TOKENS.inkSoft }, children: [t.date ? new Date(t.date).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) + " · " : "", t.departTime, " \u2192 ", t.arrivalTime] })] }), _jsxs("div", { className: "text-right", children: [_jsxs("p", { className: "text-[13.5px] font-black", style: { color: TOKENS.ink }, children: [occupied, "/", t.capacitySeats] }), _jsx("p", { className: "text-[11px]", style: { color: TOKENS.inkSoft }, children: "places occup\u00E9es" })] })] }), _jsx("div", { className: "mt-2 h-1.5 w-full overflow-hidden rounded-full", style: { background: TOKENS.line }, children: _jsx("div", { className: "h-full rounded-full", style: { width: `${Math.min(100, Math.round(fillRatio * 100))}%`, background: fillRatio > 0.85 ? TOKENS.accent : TOKENS.primary } }) }), expanded && (_jsxs("div", { className: "mt-3 flex flex-col gap-1.5 border-t pt-3", style: { borderColor: TOKENS.line }, children: [passengers.length === 0 && _jsx("p", { className: "text-[12px]", style: { color: TOKENS.inkSoft }, children: "Aucun passager pour l'instant." }), passengers.map((p) => (_jsxs("div", { className: "flex items-center justify-between", children: [_jsxs("span", { className: "text-[12.5px]", style: { color: TOKENS.ink }, children: [p.passengerName, " \u00B7 ", p.seats, " place", p.seats > 1 ? "s" : ""] }), _jsx("span", { className: "rounded-full px-2 py-0.5 text-[11px] font-semibold text-white", style: { background: STATUS_COLOR[p.status] || TOKENS.inkSoft }, children: STATUS_LABEL[p.status] || p.status })] }, p.id)))] }))] }));
}
function TransporteurDashboard({ transporteur, onBack, onLogout }) {
    const [trips, setTrips] = useState([]);
    const [reservations, setReservations] = useState([]);
    const [showQuickAdd, setShowQuickAdd] = useState(false);
    const [expandedTripId, setExpandedTripId] = useState(null);
    const [quickAddDefaultRouteId, setQuickAddDefaultRouteId] = useState(null);
    const [showFullTrips, setShowFullTrips] = useState(false);
    const refresh = useCallback(async () => {
        const myTrips = await fetchTripsForTransporteur(transporteur.id);
        setTrips(myTrips);
        const myTripIds = myTrips.map((t) => t.id);
        setReservations(await fetchReservationsForTrips(myTripIds));
    }, [transporteur.id]);
    useEffect(() => { refresh(); }, [refresh]);
    const soldToday = reservations.filter((r) => isToday(r.createdAt));
    const revenueToday = soldToday.reduce((sum, r) => sum + (r.status === "cancelled" ? Math.round((r.baseTotal || 0) * 0.1) : (r.baseTotal || 0)), 0);
    const pendingSeats = soldToday.filter((r) => r.status === "confirmed").reduce((sum, r) => sum + r.seats, 0);
    const validatedSeats = reservations.filter((r) => r.status === "validated" && isToday(r.validatedAt)).reduce((sum, r) => sum + r.seats, 0);
    const isTripFull = (t) => t.capacitySeats > 0 && t.capacitySeats - t.seats >= t.capacitySeats;
    const currentTrips = trips.filter((t) => !isTripFull(t));
    const fullTrips = trips.filter(isTripFull);
    return (_jsxs("div", { style: { background: TOKENS.bg }, className: "min-h-screen pb-10", children: [_jsx("div", { className: "sticky top-0 z-10 border-b px-4 py-4", style: { background: TOKENS.bg, borderColor: TOKENS.line }, children: _jsxs("div", { className: "flex items-center gap-3", children: [_jsx("button", { onClick: onBack, className: "flex h-9 w-9 shrink-0 items-center justify-center rounded-full", style: { background: TOKENS.card, border: `1px solid ${TOKENS.line}` }, "aria-label": "Accueil", children: _jsx(HomeIcon, { size: 16, color: TOKENS.ink }) }), _jsx("div", { className: "flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full text-[12px] font-bold text-white", style: { background: transporteur.color }, children: transporteur.logo ? _jsx("img", { src: transporteur.logo, alt: "", className: "h-full w-full object-cover" }) : transporteur.initials }), _jsxs("div", { className: "min-w-0 flex-1", children: [_jsx("p", { className: "truncate text-[16px] font-black", style: { color: TOKENS.ink }, children: transporteur.name }), _jsx("p", { className: "text-[12px]", style: { color: TOKENS.inkSoft }, children: "Tableau de bord transporteur" })] }), _jsx("button", { onClick: onLogout, className: "flex h-9 w-9 shrink-0 items-center justify-center rounded-full", style: { background: TOKENS.card, border: `1px solid ${TOKENS.line}` }, "aria-label": "Se d\u00E9connecter", children: _jsx(LogOut, { size: 16, color: TOKENS.inkSoft }) })] }) }), _jsxs("div", { className: "flex flex-col gap-4 px-5 py-4", children: [_jsx(TicketValidation, { transporteur: transporteur, onValidated: refresh }), _jsxs("div", { className: "grid grid-cols-3 gap-2.5", children: [_jsx(StatCard, { icon: TrendingUp, value: `${revenueToday.toLocaleString("fr-FR")} F`, label: "CA du jour", color: TOKENS.primary }), _jsx(StatCard, { icon: Users, value: pendingSeats, label: "R\u00E9servations", color: TOKENS.navy }), _jsx(StatCard, { icon: CheckCircle2, value: validatedSeats, label: "Valid\u00E9s", color: "#8A5A00" })] }), _jsxs("button", { onClick: () => { setQuickAddDefaultRouteId(null); setShowQuickAdd(true); }, className: "flex items-center justify-center gap-2 rounded-2xl py-3.5 text-[14px] font-bold text-white active:scale-[0.98]", style: { background: TOKENS.primary }, children: [_jsx(Plus, { size: 17 }), " Rajouter un voyage"] }), _jsxs("div", { children: [_jsxs("p", { className: "mb-2 text-[13px] font-bold", style: { color: TOKENS.inkSoft }, children: ["Voyages en cours (", currentTrips.length, ")"] }), _jsxs("div", { className: "flex flex-col gap-2.5", children: [currentTrips.length === 0 && fullTrips.length === 0 && (_jsx("p", { className: "rounded-xl px-4 py-6 text-center text-[13px]", style: { background: TOKENS.card, border: `1px solid ${TOKENS.line}`, color: TOKENS.inkSoft }, children: "Aucun voyage publi\u00E9 \u2014 utilisez \u00AB Rajouter un voyage \u00BB." })), currentTrips.map((t) => (_jsx(TripRow, { t: t, reservations: reservations, expanded: expandedTripId === t.id, onToggle: () => setExpandedTripId(expandedTripId === t.id ? null : t.id) }, t.id)))] }), fullTrips.length > 0 && (_jsxs("div", { className: "mt-3 flex items-center justify-between gap-2 rounded-xl px-3.5 py-3", style: { background: TOKENS.accentSoft }, children: [_jsxs("button", { onClick: () => setShowFullTrips((s) => !s), className: "text-[12.5px] font-semibold", style: { color: "#8A5A00" }, children: [fullTrips.length, " voyage", fullTrips.length > 1 ? "s" : "", " complet", fullTrips.length > 1 ? "s" : "", " \u2014 ", showFullTrips ? "masquer" : "voir pour l'embarquement"] }), _jsx("button", { onClick: () => {
                                            const t = fullTrips[0];
                                            const matchingRoute = transporteur.routes.find((r) => r.departCity === t.departCity && r.arrivalCity === t.arrivalCity);
                                            setQuickAddDefaultRouteId(fullTrips.length === 1 && matchingRoute ? matchingRoute.id : null);
                                            setShowQuickAdd(true);
                                        }, className: "shrink-0 rounded-lg px-3 py-1.5 text-[12px] font-bold text-white", style: { background: "#8A5A00" }, children: "Rajouter un voyage" })] })), showFullTrips && fullTrips.length > 0 && (_jsx("div", { className: "mt-2.5 flex flex-col gap-2.5", children: fullTrips.map((t) => (_jsx(TripRow, { t: t, reservations: reservations, expanded: expandedTripId === t.id, onToggle: () => setExpandedTripId(expandedTripId === t.id ? null : t.id), muted: true }, t.id))) }))] })] }), showQuickAdd && (_jsx(QuickAddTripModal, { transporteur: transporteur, defaultRouteId: quickAddDefaultRouteId, onClose: () => setShowQuickAdd(false), onCreated: () => { setShowQuickAdd(false); refresh(); } }))] }));
}
/* ============================================================
   ESPACE SUPER ADMIN — accès caché, réservé à l'exploitant
   ============================================================ */
const DARK = {
    bg: "#0A0E14",
    panel: "#12171F",
    panelBorder: "#232B36",
    text: "#E7EBF0",
    textSoft: "#8B98A5",
    danger: "#EF4444",
    dangerSoft: "#2A1518",
    accent: "#34D399",
    gold: "#FBBF24",
};
/* ---------- Barrière d'authentification maîtresse ---------- */
function AdminSetup({ onDenied, onReady }) {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirm, setConfirm] = useState("");
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const handleSubmit = async () => {
        if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
            setError("Adresse e-mail invalide.");
            return;
        }
        if (password.length < 6) {
            setError("Le mot de passe doit faire au moins 6 caractères.");
            return;
        }
        if (password !== confirm) {
            setError("Les mots de passe ne correspondent pas.");
            return;
        }
        setSubmitting(true);
        setError("");
        const created = unwrapOne(await sbRpc("signup_admin", { p_email: email.trim().toLowerCase(), p_password: password }));
        setSubmitting(false);
        if (!created || created.code) {
            setError(created && created.message === "ADMIN_EXISTS" ? "Un compte administrateur existe déjà sur cette plateforme." : "Une erreur est survenue — réessayez.");
            return;
        }
        try {
            sessionStorage.setItem(ADMIN_SESSION_KEY, "true");
        }
        catch (e) { }
        safeSet(ADMIN_EXISTS_HINT_KEY, true);
        onReady();
    };
    return (_jsxs("div", { className: "flex min-h-screen flex-col items-center justify-center px-8", style: { background: "#000" }, children: [_jsx("button", { onClick: onDenied, className: "absolute left-5 top-6 text-[18px]", style: { color: "#3A3F47" }, "aria-label": "Fermer", children: "\u00D7" }), _jsx(ShieldAlert, { size: 22, color: "#3A3F47" }), _jsx("p", { className: "mt-4 text-center text-[13px]", style: { color: "#6B7280" }, children: "Configurez votre acc\u00E8s Super Admin \u2014 cet \u00E9cran ne s'affichera qu'une seule fois sur cet appareil." }), _jsxs("div", { className: "mt-6 flex w-full max-w-[260px] flex-col gap-3", children: [_jsx("input", { type: "email", placeholder: "Votre e-mail", value: email, onChange: (e) => setEmail(e.target.value), className: "w-full rounded-lg px-3.5 py-3 text-[14px] text-white outline-none", style: { background: "#0F1217", border: "1px solid #232A33" } }), _jsx("input", { type: "password", placeholder: "Mot de passe", value: password, onChange: (e) => setPassword(e.target.value), className: "w-full rounded-lg px-3.5 py-3 text-[14px] text-white outline-none", style: { background: "#0F1217", border: "1px solid #232A33" } }), _jsx("input", { type: "password", placeholder: "Confirmer le mot de passe", value: confirm, onChange: (e) => setConfirm(e.target.value), onKeyDown: (e) => e.key === "Enter" && handleSubmit(), className: "w-full rounded-lg px-3.5 py-3 text-[14px] text-white outline-none", style: { background: "#0F1217", border: "1px solid #232A33" } }), error && _jsx("p", { className: "text-[12px]", style: { color: "#EF4444" }, children: error }), _jsx("button", { onClick: handleSubmit, disabled: submitting, className: "mt-1 rounded-lg py-3 text-[13.5px] font-bold text-white disabled:opacity-70", style: { background: "#1F8A73" }, children: submitting ? "Création…" : "Créer mon accès Admin" })] })] }));
}
function AdminLogin({ onDenied, onUnlocked }) {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const handleSubmit = async () => {
        setSubmitting(true);
        setError("");
        const ok = unwrapOne(await sbRpc("login_admin", { p_email: email.trim().toLowerCase(), p_password: password }));
        setSubmitting(false);
        if (ok !== true) {
            setError("Identifiants incorrects.");
            return;
        }
        try {
            sessionStorage.setItem(ADMIN_SESSION_KEY, "true");
        }
        catch (e) { }
        safeSet(ADMIN_EXISTS_HINT_KEY, true);
        onUnlocked();
    };
    return (_jsxs("div", { className: "flex min-h-screen flex-col items-center justify-center px-8", style: { background: "#000" }, children: [_jsx("button", { onClick: onDenied, className: "absolute left-5 top-6 text-[18px]", style: { color: "#3A3F47" }, "aria-label": "Fermer", children: "\u00D7" }), _jsx(Key, { size: 22, color: "#3A3F47" }), _jsxs("div", { className: "mt-6 flex w-full max-w-[260px] flex-col gap-3", children: [_jsx("input", { type: "email", autoFocus: true, placeholder: "E-mail", value: email, onChange: (e) => setEmail(e.target.value), className: "w-full rounded-lg px-3.5 py-3 text-[14px] text-white outline-none", style: { background: "#0F1217", border: "1px solid #232A33" } }), _jsx("input", { type: "password", placeholder: "Mot de passe", value: password, onChange: (e) => setPassword(e.target.value), onKeyDown: (e) => e.key === "Enter" && handleSubmit(), className: "w-full rounded-lg px-3.5 py-3 text-[14px] text-white outline-none", style: { background: "#0F1217", border: "1px solid #232A33" } }), error && _jsx("p", { className: "text-[12px]", style: { color: "#EF4444" }, children: error }), _jsx("button", { onClick: handleSubmit, disabled: submitting, className: "mt-1 flex items-center justify-center gap-2 rounded-lg py-3 text-[13.5px] font-bold text-white disabled:opacity-70", style: { background: "#15181D", border: "1px solid #232A33" }, children: submitting ? _jsx(Loader2, { size: 15, className: "animate-spin" }) : _jsxs(_Fragment, { children: ["D\u00E9verrouiller ", _jsx(ChevronRight, { size: 15 })] }) })] })] }));
}
/* ---------- petits éléments d'UI du panneau sombre ---------- */
function DarkStat({ icon: Icon, value, label, tint }) {
    return (_jsxs("div", { className: "flex-1 rounded-2xl p-4", style: { background: DARK.panel, border: `1px solid ${DARK.panelBorder}` }, children: [_jsx("div", { className: "mb-2 flex h-8 w-8 items-center justify-center rounded-full", style: { background: tint + "20" }, children: _jsx(Icon, { size: 15, color: tint }) }), _jsx("p", { className: "text-[19px] font-black", style: { color: DARK.text }, children: value }), _jsx("p", { className: "text-[11.5px]", style: { color: DARK.textSoft }, children: label })] }));
}
function DarkSection({ icon: Icon, title, children }) {
    return (_jsxs("div", { className: "rounded-2xl p-4", style: { background: DARK.panel, border: `1px solid ${DARK.panelBorder}` }, children: [_jsxs("p", { className: "mb-3 flex items-center gap-1.5 text-[13px] font-bold", style: { color: DARK.text }, children: [_jsx(Icon, { size: 15, color: DARK.textSoft }), " ", title] }), children] }));
}
function ConfirmDangerModal({ title, body, confirmLabel, onCancel, onConfirm }) {
    return (_jsx("div", { className: "fixed inset-0 z-30 flex items-end justify-center bg-black/70 px-4 pb-4 sm:items-center", children: _jsxs("div", { className: "w-full max-w-sm rounded-2xl p-5", style: { background: DARK.panel, border: `1px solid ${DARK.panelBorder}` }, children: [_jsx("div", { className: "flex h-10 w-10 items-center justify-center rounded-full", style: { background: DARK.dangerSoft }, children: _jsx(AlertTriangle, { size: 18, color: DARK.danger }) }), _jsx("p", { className: "mt-3 text-[15px] font-bold", style: { color: DARK.text }, children: title }), _jsx("p", { className: "mt-1 text-[13px]", style: { color: DARK.textSoft }, children: body }), _jsxs("div", { className: "mt-4 flex gap-3", children: [_jsx("button", { onClick: onCancel, className: "flex-1 rounded-xl py-3 text-[13.5px] font-semibold", style: { background: DARK.bg, color: DARK.text, border: `1px solid ${DARK.panelBorder}` }, children: "Annuler" }), _jsx("button", { onClick: onConfirm, className: "flex-1 rounded-xl py-3 text-[13.5px] font-bold text-white", style: { background: DARK.danger }, children: confirmLabel })] })] }) }));
}
/* ---------- Tableau de bord ---------- */
function AdminDashboard({ onExit }) {
    const [trips, setTrips] = useState([]);
    const [transporteurs, setTransporteurs] = useState([]);
    const [reservations, setReservations] = useState([]);
    const [lifetime, setLifetime] = useState({ ticketsSold: 0, commissionTotal: 0 });
    const [deleteTarget, setDeleteTarget] = useState(null); // { transporteur, step }
    const [showPurgeConfirm, setShowPurgeConfirm] = useState(false);
    const refresh = useCallback(async () => {
        const [tripRows, transporteurList, reservationList, stats] = await Promise.all([
            sbSelect("trips", "order=created_at.desc"),
            fetchAllTransporteurs(),
            fetchAllReservations(),
            fetchLifetimeStats(),
        ]);
        setTrips(tripRows.map(dbTripToApp));
        setTransporteurs(transporteurList);
        setReservations(reservationList);
        setLifetime(stats);
    }, []);
    useEffect(() => { refresh(); }, [refresh]);
    const realReservations = reservations.filter((r) => !r.isTest);
    const testReservations = reservations.filter((r) => r.isTest);
    const validatedCount = realReservations.filter((r) => r.status === "validated").length;
    const handleDeleteConfirmed = async () => {
        const target = deleteTarget.transporteur;
        await sbRpc("admin_delete_transporteur", { p_id: target.id });
        setDeleteTarget(null);
        refresh();
    };
    const handlePurgeValidated = async () => {
        await sbRpc("admin_purge_validated_reservations", {});
        setShowPurgeConfirm(false);
        refresh();
    };
    const handleGenerateTestTicket = async () => {
        const anyTrip = trips[0];
        if (!anyTrip)
            return;
        await sbRpc("admin_generate_test_ticket", {
            p_trip_id: anyTrip.id,
            p_reference: genRef(),
            p_personal_code: "TEST" + Math.floor(1000 + Math.random() * 9000),
            p_price: anyTrip.price,
            p_route_label: `${anyTrip.departCity} → ${anyTrip.arrivalCity}`,
        });
        refresh();
    };
    const handleClearTestTickets = async () => {
        await sbRpc("admin_clear_test_tickets", {});
        refresh();
    };
    const journal = [...realReservations].sort((a, b) => b.createdAt - a.createdAt).slice(0, 12);
    return (_jsxs("div", { className: "min-h-screen pb-10", style: { background: DARK.bg }, children: [_jsxs("div", { className: "sticky top-0 z-10 flex items-center gap-3 border-b px-5 py-4", style: { background: DARK.bg, borderColor: DARK.panelBorder }, children: [_jsx(LayoutDashboard, { size: 18, color: DARK.text }), _jsxs("div", { className: "flex-1", children: [_jsx("p", { className: "text-[15px] font-black", style: { color: DARK.text }, children: "Panneau de contr\u00F4le" }), _jsxs("p", { className: "flex items-center gap-1 text-[11px]", style: { color: DARK.danger }, children: [_jsx(ShieldAlert, { size: 11 }), " Acc\u00E8s restreint"] })] }), _jsx("button", { onClick: () => { try {
                            sessionStorage.removeItem(ADMIN_SESSION_KEY);
                        }
                        catch (e) { } onExit(); }, className: "flex h-9 w-9 items-center justify-center rounded-full", style: { background: DARK.panel, border: `1px solid ${DARK.panelBorder}` }, "aria-label": "Verrouiller et quitter", children: _jsx(Key, { size: 15, color: DARK.textSoft }) })] }), _jsxs("div", { className: "flex flex-col gap-4 px-5 py-4", children: [_jsxs("div", { className: "grid grid-cols-3 gap-2.5", children: [_jsx(DarkStat, { icon: Bus, value: trips.length, label: "Trajets programm\u00E9s", tint: DARK.text }), _jsx(DarkStat, { icon: TicketIcon, value: lifetime.ticketsSold, label: "Billets vendus (total)", tint: DARK.gold }), _jsx(DarkStat, { icon: Landmark, value: `${lifetime.commissionTotal.toLocaleString("fr-FR")} F`, label: "Mon CA (commissions)", tint: DARK.accent })] }), _jsx(DarkSection, { icon: Building2, title: `Transporteurs (${transporteurs.length})`, children: _jsxs("div", { className: "flex flex-col gap-2", children: [transporteurs.map((t) => (_jsxs("div", { className: "flex items-center gap-3 rounded-xl p-2.5", style: { background: DARK.bg, border: `1px solid ${DARK.panelBorder}` }, children: [_jsx("div", { className: "flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full text-[11px] font-bold text-white", style: { background: t.color }, children: t.logo ? _jsx("img", { src: t.logo, alt: "", className: "h-full w-full object-cover" }) : t.initials }), _jsxs("div", { className: "min-w-0 flex-1", children: [_jsx("p", { className: "truncate text-[13px] font-bold", style: { color: DARK.text }, children: t.name }), _jsxs("p", { className: "truncate text-[11.5px]", style: { color: DARK.textSoft }, children: [t.managerFirstName, " ", t.managerLastName, " \u00B7 ", t.phone] })] }), _jsx("button", { onClick: () => setDeleteTarget({ transporteur: t, step: 1 }), className: "shrink-0 rounded-lg px-2.5 py-2", style: { background: DARK.dangerSoft }, "aria-label": "Purger le compte", children: _jsx(Trash2, { size: 14, color: DARK.danger }) })] }, t.id))), transporteurs.length === 0 && _jsx("p", { className: "text-[12.5px]", style: { color: DARK.textSoft }, children: "Aucun transporteur inscrit." })] }) }), _jsxs(DarkSection, { icon: Eraser, title: "Purge des billets valid\u00E9s", children: [_jsxs("div", { className: "flex items-center justify-between", children: [_jsxs("div", { children: [_jsx("p", { className: "text-[20px] font-black", style: { color: DARK.text }, children: validatedCount }), _jsx("p", { className: "text-[11.5px]", style: { color: DARK.textSoft }, children: "billets \u00AB Valid\u00E9 \u00BB en base active" })] }), _jsx("button", { onClick: () => setShowPurgeConfirm(true), disabled: validatedCount === 0, className: "rounded-xl px-4 py-2.5 text-[13px] font-bold text-white disabled:opacity-30", style: { background: DARK.danger }, children: "Purger" })] }), _jsx("p", { className: "mt-2 text-[11px]", style: { color: DARK.textSoft }, children: "Le chiffre d'affaires et les commissions cumul\u00E9es restent intacts apr\u00E8s la purge." })] }), _jsx(DarkSection, { icon: ClipboardCheck, title: "Tickets de test", children: _jsxs("div", { className: "flex items-center justify-between", children: [_jsxs("p", { className: "text-[13px]", style: { color: DARK.text }, children: [testReservations.length, " ticket", testReservations.length > 1 ? "s" : "", " de test actif", testReservations.length > 1 ? "s" : ""] }), _jsxs("div", { className: "flex gap-2", children: [_jsx("button", { onClick: handleGenerateTestTicket, disabled: trips.length === 0, className: "rounded-lg px-3 py-2 text-[12px] font-semibold disabled:opacity-30", style: { background: DARK.bg, color: DARK.text, border: `1px solid ${DARK.panelBorder}` }, children: "G\u00E9n\u00E9rer" }), _jsx("button", { onClick: handleClearTestTickets, disabled: testReservations.length === 0, className: "rounded-lg px-3 py-2 text-[12px] font-semibold text-white disabled:opacity-30", style: { background: "#4B5563" }, children: "Vider" })] })] }) }), _jsx(DarkSection, { icon: Wallet, title: "Journal des flux financiers", children: _jsxs("div", { className: "flex flex-col gap-2", children: [journal.length === 0 && _jsx("p", { className: "text-[12.5px]", style: { color: DARK.textSoft }, children: "Aucune transaction pour l'instant." }), journal.map((r) => (_jsxs("div", { className: "flex items-center justify-between rounded-lg px-2.5 py-2", style: { background: DARK.bg }, children: [_jsxs("div", { className: "min-w-0", children: [_jsx("p", { className: "truncate text-[12.5px] font-semibold", style: { color: DARK.text }, children: r.route }), _jsx("p", { className: "text-[11px]", style: { color: DARK.textSoft }, children: new Date(r.createdAt).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) })] }), _jsxs("div", { className: "shrink-0 text-right", children: [_jsxs("p", { className: "text-[12px]", style: { color: DARK.text }, children: ["Transporteur : ", r.baseTotal.toLocaleString("fr-FR"), " F"] }), _jsxs("p", { className: "text-[12px] font-bold", style: { color: DARK.accent }, children: ["Commission : ", r.fee.toLocaleString("fr-FR"), " F"] })] })] }, r.id)))] }) })] }), deleteTarget && deleteTarget.step === 1 && (_jsx(ConfirmDangerModal, { title: `Purger ${deleteTarget.transporteur.name} ?`, body: "Cette compagnie sera retir\u00E9e de la plateforme et ses voyages en cours seront annul\u00E9s.", confirmLabel: "Continuer", onCancel: () => setDeleteTarget(null), onConfirm: () => setDeleteTarget({ ...deleteTarget, step: 2 }) })), deleteTarget && deleteTarget.step === 2 && (_jsx(ConfirmDangerModal, { title: "Confirmation d\u00E9finitive", body: `Cette action est irréversible. Supprimer définitivement « ${deleteTarget.transporteur.name} » et tous ses voyages ?`, confirmLabel: "Oui, supprimer d\u00E9finitivement", onCancel: () => setDeleteTarget(null), onConfirm: handleDeleteConfirmed })), showPurgeConfirm && (_jsx(ConfirmDangerModal, { title: "Purger les billets valid\u00E9s ?", body: "Les billets d\u00E9j\u00E0 embarqu\u00E9s seront supprim\u00E9s de la base active. Le chiffre d'affaires et les commissions cumul\u00E9es ne seront pas affect\u00E9s.", confirmLabel: "Purger d\u00E9finitivement", onCancel: () => setShowPurgeConfirm(false), onConfirm: handlePurgeValidated }))] }));
}
/* ---------- APP racine ---------- */
function ParcelFlow({ onBack, initialStage = "form" }) {
    const [stage, setStage] = useState(initialStage);
    const [form, setForm] = useState({ senderName: "", senderPhone: "", recipientName: "", recipientPhone: "", fromCity: "", toCity: "", description: "" });
    const [parcel, setParcel] = useState(null);
    const [code, setCode] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    const createPayment = async () => {
        if (!form.senderName.trim() || !form.senderPhone.trim() || !form.recipientName.trim() || !form.recipientPhone.trim() || !form.fromCity.trim() || !form.toCity.trim()) {
            setError("Complétez les informations de l'expéditeur, du destinataire et du trajet."); return;
        }
        setBusy(true); setError("");
        const result = unwrapOne(await sbRpc("start_parcel_payment", {
            p_sender_name: form.senderName.trim(), p_sender_phone: form.senderPhone.trim(),
            p_recipient_name: form.recipientName.trim(), p_recipient_phone: form.recipientPhone.trim(),
            p_from_city: form.fromCity.trim(), p_to_city: form.toCity.trim(),
            p_description: form.description.trim(), p_platform_fee: 300
        }));
        setBusy(false);
        if (!result || !result.payment_url || !result.payment_id) {
            setError("Le service de paiement n'est pas encore connecté ou n'a pas pu créer le paiement. Aucun ticket n'a été émis."); return;
        }
        safeSet("easytransport_parcel_pending", { paymentId: result.payment_id, form });
        window.location.href = result.payment_url;
    };
    const verifyPaymentReturn = async () => {
        const params = new URLSearchParams(window.location.search);
        const paymentId = params.get("parcel_payment_id");
        if (!paymentId || params.get("parcel_payment") !== "success") return;
        setBusy(true); setError("");
        const result = unwrapOne(await sbRpc("confirm_parcel_payment", { p_payment_id: paymentId }));
        setBusy(false);
        if (!result || result.payment_status !== "paid" || !result.pickup_code) {
            setError("Le paiement n'a pas été confirmé par le prestataire. Aucun ticket de retrait n'est disponible."); return;
        }
        setParcel(result); setCode(result.pickup_code); setStage("ticket");
        safeSet("easytransport_last_parcel_ticket", result);
        window.history.replaceState({}, "", window.location.pathname);
    };
    useEffect(() => { verifyPaymentReturn(); }, []);
    const shareText = parcel ? `Colis EasyTransport\nCode de retrait : ${parcel.pickup_code}\nDe ${parcel.from_city} vers ${parcel.to_city}. Destinataire : ${parcel.recipient_name}.` : "";
    if (stage === "ticket" && parcel) return (_jsxs("div", { className: "min-h-screen px-5 py-6", style: { background: TOKENS.bg }, children: [_jsx(TopBar, { title: "Ticket de colis", onBack: onBack }), _jsxs("div", { className: "mt-5 rounded-2xl p-5", style: { background: TOKENS.card, border: `1px solid ${TOKENS.line}` }, children: [_jsx("div", { className: "flex items-center gap-2", children: [_jsx(CheckCircle2, { color: TOKENS.primary }), _jsx("p", { className: "font-bold", style: { color: TOKENS.primary }, children: "Paiement confirmé" })] }), _jsx("p", { className: "mt-4 text-[12px]", style: { color: TOKENS.inkSoft }, children: "CODE DE RETRAIT" }), _jsx("p", { className: "mt-1 text-3xl font-black tracking-widest", style: { color: TOKENS.ink }, children: parcel.pickup_code }), _jsxs("p", { className: "mt-3 text-[13px]", style: { color: TOKENS.inkSoft }, children: [parcel.from_city, " → ", parcel.to_city] }), _jsxs("p", { className: "mt-1 text-[13px]", style: { color: TOKENS.ink }, children: ["Destinataire : ", parcel.recipient_name] }), _jsxs("p", { className: "mt-1 text-[13px]", style: { color: TOKENS.ink }, children: ["Frais plateforme : 300 F"] }), _jsxs("div", { className: "mt-5 grid grid-cols-2 gap-3", children: [_jsx("a", { href: `https://wa.me/${String(parcel.recipient_phone || form.recipientPhone).replace(/[^0-9]/g, "")}?text=${encodeURIComponent(shareText)}`, target: "_blank", rel: "noreferrer", className: "flex items-center justify-center gap-2 rounded-xl py-3 text-[13px] font-bold text-white", style: { background: "#168C55" }, children: [_jsx(MessageCircle, { size: 16 }), " WhatsApp"] }), _jsx("a", { href: `sms:${parcel.recipient_phone || form.recipientPhone}?body=${encodeURIComponent(shareText)}`, className: "flex items-center justify-center gap-2 rounded-xl py-3 text-[13px] font-bold", style: { background: TOKENS.primarySoft, color: TOKENS.primary }, children: [_jsx(Smartphone, { size: 16 }), " SMS"] })] })] }), _jsx("button", { onClick: onBack, className: "mt-4 w-full rounded-xl py-3 text-[14px] font-semibold", style: { color: TOKENS.inkSoft }, children: "Retour à l'accueil" })] }));
    if (stage === "pay") return (_jsxs("div", { className: "min-h-screen px-5 py-6", style: { background: TOKENS.bg }, children: [_jsx(TopBar, { title: "Paiement du colis", onBack: () => setStage("form") }), _jsxs("div", { className: "mt-5 rounded-2xl p-5", style: { background: TOKENS.card, border: `1px solid ${TOKENS.line}` }, children: [_jsx("p", { className: "text-[13px]", style: { color: TOKENS.inkSoft }, children: "Frais fixes de la plateforme" }), _jsx("p", { className: "mt-1 text-3xl font-black", style: { color: TOKENS.primary }, children: "300 FCFA" }), _jsx("p", { className: "mt-3 text-[13px]", style: { color: TOKENS.inkSoft }, children: "Après validation effective par le prestataire de paiement, votre ticket avec code de retrait sera généré. Ne saisissez pas votre PIN Mobile Money sur EasyTransport." }), error && _jsx("p", { className: "mt-4 text-[12px]", style: { color: TOKENS.danger }, children: error }), _jsx("button", { onClick: createPayment, disabled: busy, className: "mt-5 w-full rounded-xl py-4 text-[14px] font-bold text-white disabled:opacity-60", style: { background: TOKENS.primary }, children: busy ? "Préparation du paiement…" : "Payer 300 FCFA" })] }), _jsx("p", { className: "mt-4 text-[11px]", style: { color: TOKENS.inkSoft }, children: "Le ticket n'est jamais créé à partir d'un simple clic : il faut une confirmation serveur du paiement." })] }));
    return (_jsxs("div", { className: "min-h-screen pb-8", style: { background: TOKENS.bg }, children: [_jsx(TopBar, { title: "Envoyer un colis", onBack: onBack }), _jsxs("div", { className: "flex flex-col gap-3 px-5 py-5", children: [_jsx(Field, { icon: User, label: "Nom de l'expéditeur", children: _jsx("input", { className: inputBase, value: form.senderName, onChange: update("senderName"), placeholder: "Nom complet" }) }), _jsx(Field, { icon: Phone, label: "Téléphone de l'expéditeur", children: _jsx("input", { className: inputBase, value: form.senderPhone, onChange: update("senderPhone"), placeholder: "+241…", inputMode: "tel" }) }), _jsx(Field, { icon: User, label: "Nom du destinataire", children: _jsx("input", { className: inputBase, value: form.recipientName, onChange: update("recipientName"), placeholder: "Nom complet" }) }), _jsx(Field, { icon: Phone, label: "Téléphone du destinataire", children: _jsx("input", { className: inputBase, value: form.recipientPhone, onChange: update("recipientPhone"), placeholder: "+241…", inputMode: "tel" }) }), _jsxs("div", { className: "grid grid-cols-2 gap-3", children: [_jsx(Field, { icon: MapPin, label: "Ville d'envoi", children: _jsx("input", { className: inputBase, value: form.fromCity, onChange: update("fromCity"), placeholder: "Départ" }) }), _jsx(Field, { icon: MapPin, label: "Ville d'arrivée", children: _jsx("input", { className: inputBase, value: form.toCity, onChange: update("toCity"), placeholder: "Destination" }) })] }), _jsx(Field, { icon: Package, label: "Description du colis (facultatif)", children: _jsx("input", { className: inputBase, value: form.description, onChange: update("description"), placeholder: "Ex. vêtements, documents…" }) }), error && _jsx("p", { className: "text-[12px]", style: { color: TOKENS.danger }, children: error }), _jsx("button", { onClick: () => { setError(""); setStage("pay"); }, className: "mt-2 rounded-xl py-4 text-[14px] font-bold text-white", style: { background: TOKENS.primary }, children: "Continuer vers le paiement" })] })] }));
}
function ParcelGuichet({ onBack }) {
    const [pickupCode, setPickupCode] = useState(""); const [busy, setBusy] = useState(false); const [message, setMessage] = useState(""); const [error, setError] = useState("");
    const validate = async () => {
        if (!pickupCode.trim()) { setError("Saisissez le code de retrait."); return; }
        setBusy(true); setError(""); setMessage("");
        const result = unwrapOne(await sbRpc("validate_parcel_pickup_and_notify", { p_pickup_code: pickupCode.trim().toUpperCase() }));
        setBusy(false);
        if (!result || result.ok !== true) { setError((result && result.message) || "Code invalide, colis déjà retiré ou service guichet indisponible."); return; }
        setMessage(`Retrait confirmé. Une notification a été demandée à l'expéditeur du colis ${result.parcel_reference || ""}.`); setPickupCode("");
    };
    return (_jsxs("div", { className: "min-h-screen px-5 py-6", style: { background: TOKENS.bg }, children: [_jsx(TopBar, { title: "Retrait au guichet", onBack: onBack }), _jsxs("div", { className: "mt-5 rounded-2xl p-5", style: { background: TOKENS.card, border: `1px solid ${TOKENS.line}` }, children: [_jsx(Field, { icon: Key, label: "Code de retrait", children: _jsx("input", { className: inputBase, value: pickupCode, onChange: (e) => setPickupCode(e.target.value.toUpperCase()), placeholder: "Code communiqué par le destinataire", autoCapitalize: "characters" }) }), error && _jsx("p", { className: "mt-3 text-[12px]", style: { color: TOKENS.danger }, children: error }), message && _jsx("p", { className: "mt-3 text-[12px] font-semibold", style: { color: TOKENS.primary }, children: message }), _jsx("button", { onClick: validate, disabled: busy, className: "mt-4 w-full rounded-xl py-3.5 text-[14px] font-bold text-white disabled:opacity-60", style: { background: TOKENS.primary }, children: busy ? "Validation…" : "Valider le retrait" })] })] }));
}
export default function App() {
    const [route, setRoute] = useState(() => new URLSearchParams(window.location.search).has("parcel_payment_id") ? "parcel-flow" : "home");
    const [search, setSearch] = useState(null);
    const [selectedTrip, setSelectedTrip] = useState(null);
    const [reservation, setReservation] = useState(null);
    const [transporteur, setTransporteur] = useState(null);
    useEffect(() => {
        const lastTicket = safeGet(LAST_TICKET_KEY, null);
        if (lastTicket) {
            setSearch(lastTicket.search);
            setSelectedTrip(lastTicket.trip);
            setReservation(lastTicket.reservation);
            setRoute("client-ticket");
        }
    }, []);
    const goHome = () => {
        try {
            localStorage.removeItem(LAST_TICKET_KEY);
        }
        catch (e) { }
        setSearch(null);
        setSelectedTrip(null);
        setReservation(null);
        setRoute("home");
    };
    const handleHomeSelect = async (id) => {
        if (id === "colis") { setRoute("parcel-flow"); }
        else if (id === "guichet-colis") { setRoute("parcel-guichet"); }
        else if (id === "transporteur") {
            const existing = safeGet(CURRENT_TRANSPORTEUR_KEY, null);
            if (existing) {
                setTransporteur(existing);
                setRoute("transporteur-dashboard");
            }
            else
                setRoute("transporteur-login");
        }
        else if (id === "admin-secret") {
            let alreadyUnlocked = false;
            try {
                alreadyUnlocked = sessionStorage.getItem(ADMIN_SESSION_KEY) === "true";
            }
            catch (e) { }
            if (alreadyUnlocked) {
                setRoute("admin-dashboard");
                return;
            }
            if (safeGet(ADMIN_EXISTS_HINT_KEY, false) === true) {
                setRoute("admin-login");
                return;
            }
            let exists = false;
            try {
                exists = unwrapOne(await sbRpc("admin_account_exists", {})) === true;
            }
            catch (e) {
                exists = false; // réseau indisponible — on part quand même sur l'écran de création
            }
            setRoute(exists ? "admin-login" : "admin-setup");
        }
        else {
            setRoute(id);
        }
    };
    const handlePaymentConfirmed = async ({ method, subtotal, fee, total }) => {
        const seatsRequested = Number(search.passagers);
        const createdRow = unwrapOne(await sbRpc("create_reservation", {
            p_trip_id: selectedTrip.id,
            p_seats: seatsRequested,
            p_reference: genRef(),
            p_personal_code: makePersonalCode(search.nom, search.prenom, search.telephone),
            p_passenger_name: `${search.prenom} ${search.nom}`,
            p_passenger_phone: search.telephone,
            p_travel_date: search.date,
            p_route_label: `${selectedTrip.departCity} → ${selectedTrip.arrivalCity}`,
            p_payment_method: method,
            p_base_total: subtotal,
            p_fee: fee,
            p_total_paid: total,
        }));
        if (!createdRow)
            return false; // plus assez de places (réservé entre-temps par quelqu'un d'autre)
        const newReservation = dbReservationToApp(createdRow);
        safeSet(LAST_TICKET_KEY, { reservation: newReservation, trip: selectedTrip, search });
        setReservation(newReservation);
        setRoute("client-ticket");
        return true;
    };
    return (_jsxs("div", { className: "min-h-screen w-full font-sans", style: { color: TOKENS.ink }, children: [route === "parcel-flow" && _jsx(ParcelFlow, { onBack: goHome }), route === "parcel-guichet" && _jsx(ParcelGuichet, { onBack: goHome }), route === "home" && _jsx(HomeScreen, { onSelect: handleHomeSelect }), route === "client" && (_jsx(ClientSearchForm, { onBack: goHome, onSubmit: (data) => { setSearch(data); setRoute("client-select"); } })), route === "client-select" && search && (_jsx(ClientTripSelection, { search: search, onBack: () => setRoute("client"), onSelectTrip: (trip) => { setSelectedTrip(trip); setRoute("client-payment"); } })), route === "client-payment" && selectedTrip && search && (_jsx(ClientPayment, { trip: selectedTrip, search: search, onBack: () => setRoute("client-select"), onPay: handlePaymentConfirmed })), route === "client-ticket" && reservation && selectedTrip && search && (_jsx(ClientTicket, { reservation: reservation, trip: selectedTrip, search: search, onHome: goHome })), route === "transporteur-login" && (_jsx(TransporteurLogin, { onBack: goHome, onGoSignup: () => setRoute("transporteur-signup"), onLoginSuccess: (profile) => { setTransporteur(profile); setRoute("transporteur-dashboard"); } })), route === "transporteur-signup" && (_jsx(TransporteurSignup, { onBack: goHome, onGoLogin: () => setRoute("transporteur-login"), onSignupSuccess: (profile) => { setTransporteur(profile); setRoute("transporteur-dashboard"); } })), route === "transporteur-dashboard" && transporteur && (_jsx(TransporteurDashboard, { transporteur: transporteur, onBack: goHome, onLogout: () => { try {
                    localStorage.removeItem(CURRENT_TRANSPORTEUR_KEY);
                }
                catch (e) { } setTransporteur(null); goHome(); } })), route === "admin-setup" && _jsx(AdminSetup, { onDenied: goHome, onReady: () => setRoute("admin-dashboard") }), route === "admin-login" && _jsx(AdminLogin, { onDenied: goHome, onUnlocked: () => setRoute("admin-dashboard") }), route === "admin-dashboard" && _jsx(AdminDashboard, { onExit: goHome })] }));
}
