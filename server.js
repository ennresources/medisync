/**
 * MediSync HMS — Backend API Server
 * Node.js + Express  |  In-memory data store (production: replace with PostgreSQL)
 * 
 * Endpoints:
 *   POST /api/auth/login
 *   POST /api/auth/register
 *   GET  /api/dashboard/stats
 *   GET  /api/hospitals
 *   GET  /api/hospitals/:id
 *   GET  /api/users/subscribers
 *   GET  /api/drugs/search?q=&lcda=
 *   GET  /api/pharmacies?lcda=
 *   POST /api/appointments
 *   GET  /api/appointments
 *   GET  /api/prescriptions
 *   POST /api/prescriptions/:id/search-drugs
 */

const express    = require('express');
const cors       = require('cors');
const bcrypt     = require('bcryptjs');
const jwt        = require('jsonwebtoken');
const rateLimit  = require('express-rate-limit');
const helmet     = require('helmet');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET || 'medisync-dev-secret-2025';

// ── Middleware ──────────────────────────────────────────────────────
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: '*', methods: ['GET','POST','PUT','DELETE','PATCH'], allowedHeaders: ['Content-Type','Authorization'] }));
app.use(express.json());
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 500 }));

// ── In-Memory Data Store ────────────────────────────────────────────
const db = {
  users: [
    { id: 'u1', name: 'Dr. Adaeze Okonkwo', email: 'admin@medisync.ng', password: bcrypt.hashSync('admin123', 10), role: 'admin', lcda: 'Lagos Island', plan: 'Elite', joinedAt: '2025-01-01', active: true },
    { id: 'u2', name: 'Chidi Okafor', email: 'chidi@example.com', password: bcrypt.hashSync('user123', 10), role: 'subscriber', lcda: 'Lekki Phase 1', plan: 'Premium', joinedAt: '2025-01-15', active: true },
    { id: 'u3', name: 'Funmi Adeleke', email: 'funmi@example.com', password: bcrypt.hashSync('user123', 10), role: 'subscriber', lcda: 'Ikeja GRA', plan: 'Standard', joinedAt: '2025-02-01', active: true },
    { id: 'u4', name: 'Emeka Nwosu', email: 'emeka@example.com', password: bcrypt.hashSync('user123', 10), role: 'hospital_admin', lcda: 'Victoria Island', plan: 'Growth', joinedAt: '2025-01-20', active: true },
  ],

  hospitals: [
    { id: 'h1', name: 'Victoria Island Specialist Clinic', lcda: 'Lagos Island', lga: 'Lagos Island', address: '14 Adeola Odeku St, VI, Lagos', tier: 'Growth', patients: 1240, beds: 45, specialties: ['General Medicine','Cardiology','Obstetrics'], hmoPartners: ['Hygeia','Leadway','AXA Mansard'], phone: '+234 811 000 1001', rating: 4.6, waitTime: 18, nhiaAccredited: true, activeHMS: true, joinedAt: '2025-01-10' },
    { id: 'h2', name: 'Lekki Premier Hospital', lcda: 'Eti-Osa II', lga: 'Eti-Osa', address: '22 Admiralty Way, Lekki Phase 1', tier: 'Scale', patients: 3200, beds: 120, specialties: ['General Medicine','Paediatrics','Surgery','Oncology'], hmoPartners: ['Hygeia','Leadway','AXA Mansard','Reliance','Total Health'], phone: '+234 811 000 1002', rating: 4.8, waitTime: 12, nhiaAccredited: true, activeHMS: true, joinedAt: '2025-01-05' },
    { id: 'h3', name: 'Ikeja Medical Centre', lcda: 'Ikeja', lga: 'Ikeja', address: '7 Oba Akran Ave, Ikeja, Lagos', tier: 'Growth', patients: 980, beds: 35, specialties: ['General Medicine','ENT','Orthopaedics'], hmoPartners: ['NHIS','Leadway'], phone: '+234 811 000 1003', rating: 4.4, waitTime: 22, nhiaAccredited: true, activeHMS: true, joinedAt: '2025-02-01' },
    { id: 'h4', name: 'Surulere Health Centre', lcda: 'Surulere', lga: 'Surulere', address: '33 Bode Thomas St, Surulere', tier: 'Starter', patients: 420, beds: 18, specialties: ['General Medicine','Family Practice'], hmoPartners: ['NHIS'], phone: '+234 811 000 1004', rating: 4.1, waitTime: 30, nhiaAccredited: false, activeHMS: true, joinedAt: '2025-03-01' },
    { id: 'h5', name: 'Yaba Specialist Hospital', lcda: 'Yaba', lga: 'Lagos Mainland', address: '5 Herbert Macaulay Way, Yaba', tier: 'Growth', patients: 1650, beds: 65, specialties: ['Psychiatry','Neurology','Internal Medicine'], hmoPartners: ['Hygeia','AXA Mansard','NHIS'], phone: '+234 811 000 1005', rating: 4.5, waitTime: 15, nhiaAccredited: true, activeHMS: true, joinedAt: '2025-01-25' },
    { id: 'h6', name: 'Ajah General Hospital', lcda: 'Ajah', lga: 'Eti-Osa', address: '12 Abraham Adesanya Est, Ajah', tier: 'Starter', patients: 310, beds: 22, specialties: ['General Medicine','Maternity'], hmoPartners: ['NHIS','Leadway'], phone: '+234 811 000 1006', rating: 4.0, waitTime: 35, nhiaAccredited: false, activeHMS: true, joinedAt: '2025-04-01' },
  ],

  pharmacies: [
    { id: 'p1', name: 'HealthPlus Pharmacy — VI', lcda: 'Lagos Island', lga: 'Lagos Island', address: '1 Adeola Odeku St, VI', tier: 'Platinum', phone: '+234 812 001 0001', rating: 4.7, delivery: true, openNow: true, distance: '0.4 km', inventory: 4200 },
    { id: 'p2', name: 'Medplus Pharmacy — Lekki', lcda: 'Eti-Osa II', lga: 'Eti-Osa', address: '15 Admiralty Way, Lekki', tier: 'Platinum', phone: '+234 812 001 0002', rating: 4.8, delivery: true, openNow: true, distance: '1.2 km', inventory: 3800 },
    { id: 'p3', name: 'Drugfield — Ikeja', lcda: 'Ikeja', lga: 'Ikeja', address: '4 Oba Akran Ave, Ikeja', tier: 'Gold', phone: '+234 812 001 0003', rating: 4.3, delivery: false, openNow: true, distance: '0.8 km', inventory: 2100 },
    { id: 'p4', name: 'Alpha Pharmacy — Surulere', lcda: 'Surulere', lga: 'Surulere', address: '22 Bode Thomas, Surulere', tier: 'Silver', phone: '+234 812 001 0004', rating: 4.0, delivery: false, openNow: false, distance: '1.5 km', inventory: 980 },
    { id: 'p5', name: 'Medplus Pharmacy — Yaba', lcda: 'Yaba', lga: 'Lagos Mainland', address: '8 Herbert Macaulay Way, Yaba', tier: 'Gold', phone: '+234 812 001 0005', rating: 4.5, delivery: true, openNow: true, distance: '0.6 km', inventory: 2800 },
    { id: 'p6', name: 'Community Pharmacy — Ajah', lcda: 'Ajah', lga: 'Eti-Osa', address: '3 Abraham Adesanya, Ajah', tier: 'Silver', phone: '+234 812 001 0006', rating: 3.9, delivery: false, openNow: true, distance: '2.1 km', inventory: 620 },
  ],

  drugs: [
    { id: 'd1', name: 'Amlodipine', genericName: 'Amlodipine Besylate', category: 'Antihypertensive', dosageForms: ['5mg tablet','10mg tablet'], nafdacNo: 'A4-2341', rxRequired: true },
    { id: 'd2', name: 'Metformin', genericName: 'Metformin HCl', category: 'Antidiabetic', dosageForms: ['500mg tablet','850mg tablet','1000mg tablet'], nafdacNo: 'A4-1892', rxRequired: true },
    { id: 'd3', name: 'Amoxicillin', genericName: 'Amoxicillin Trihydrate', category: 'Antibiotic', dosageForms: ['250mg capsule','500mg capsule','125mg/5ml suspension'], nafdacNo: 'A4-0024', rxRequired: true },
    { id: 'd4', name: 'Paracetamol', genericName: 'Acetaminophen', category: 'Analgesic/Antipyretic', dosageForms: ['500mg tablet','1g tablet','120mg/5ml syrup'], nafdacNo: 'A4-0001', rxRequired: false },
    { id: 'd5', name: 'Lisinopril', genericName: 'Lisinopril', category: 'ACE Inhibitor', dosageForms: ['5mg tablet','10mg tablet','20mg tablet'], nafdacNo: 'A4-3102', rxRequired: true },
    { id: 'd6', name: 'Atorvastatin', genericName: 'Atorvastatin Calcium', category: 'Statin/Lipid-lowering', dosageForms: ['10mg tablet','20mg tablet','40mg tablet'], nafdacNo: 'A4-4512', rxRequired: true },
    { id: 'd7', name: 'Metronidazole', genericName: 'Metronidazole', category: 'Antibiotic/Antiprotozoal', dosageForms: ['200mg tablet','400mg tablet','500mg suppository'], nafdacNo: 'A4-0087', rxRequired: true },
    { id: 'd8', name: 'Salbutamol', genericName: 'Albuterol Sulphate', category: 'Bronchodilator', dosageForms: ['100mcg inhaler','2mg tablet','4mg tablet'], nafdacNo: 'A4-0234', rxRequired: true },
    { id: 'd9', name: 'Omeprazole', genericName: 'Omeprazole', category: 'Proton Pump Inhibitor', dosageForms: ['20mg capsule','40mg capsule'], nafdacNo: 'A4-2188', rxRequired: false },
    { id: 'd10', name: 'Vitamin C', genericName: 'Ascorbic Acid', category: 'Vitamin/Supplement', dosageForms: ['100mg tablet','200mg tablet','500mg tablet'], nafdacNo: 'A4-0018', rxRequired: false },
  ],

  pharmacyInventory: [
    // [pharmacyId, drugId, dosageForm, unitPrice, stockQty, available]
    ['p1','d1','5mg tablet', 1800, 240, true],  ['p1','d1','10mg tablet', 2400, 180, true],
    ['p1','d2','500mg tablet', 1200, 320, true],  ['p1','d3','500mg capsule', 2800, 150, true],
    ['p1','d4','500mg tablet', 450, 500, true],   ['p1','d5','10mg tablet', 2200, 90, true],
    ['p1','d6','20mg tablet', 3500, 120, true],   ['p1','d9','20mg capsule', 1600, 200, true],
    ['p2','d1','5mg tablet', 1750, 300, true],    ['p2','d1','10mg tablet', 2350, 200, true],
    ['p2','d2','500mg tablet', 1150, 400, true],  ['p2','d2','850mg tablet', 1800, 220, true],
    ['p2','d5','10mg tablet', 2150, 150, true],   ['p2','d6','40mg tablet', 5200, 80, true],
    ['p2','d7','400mg tablet', 1400, 180, true],  ['p2','d8','100mcg inhaler', 8500, 40, true],
    ['p3','d3','500mg capsule', 2950, 100, true], ['p3','d4','500mg tablet', 480, 350, true],
    ['p3','d7','400mg tablet', 1500, 120, true],  ['p3','d9','20mg capsule', 1700, 130, true],
    ['p3','d10','500mg tablet', 900, 200, true],  ['p4','d4','500mg tablet', 500, 200, true],
    ['p4','d10','200mg tablet', 600, 150, true],  ['p5','d2','500mg tablet', 1100, 280, true],
    ['p5','d3','250mg capsule', 1800, 90, true],  ['p5','d8','2mg tablet', 1200, 60, true],
    ['p5','d9','20mg capsule', 1550, 170, true],  ['p6','d4','500mg tablet', 520, 100, true],
  ],

  appointments: [
    { id: 'a1', userId: 'u2', hospitalId: 'h2', doctorName: 'Dr. Iyke Okonkwo', specialty: 'Cardiology', date: '2025-02-10', time: '10:00', status: 'completed', queueToken: 'LPH-042' },
    { id: 'a2', userId: 'u2', hospitalId: 'h1', doctorName: 'Dr. Amaka Eze', specialty: 'General Medicine', date: '2025-02-18', time: '09:30', status: 'upcoming', queueToken: 'VI-018' },
    { id: 'a3', userId: 'u3', hospitalId: 'h3', doctorName: 'Dr. Bayo Adeyemo', specialty: 'ENT', date: '2025-02-20', time: '11:00', status: 'upcoming', queueToken: 'IMC-031' },
  ],

  prescriptions: [
    {
      id: 'rx1', userId: 'u2', hospitalId: 'h2', doctorName: 'Dr. Iyke Okonkwo',
      date: '2025-02-10', status: 'active',
      drugs: [
        { drugId: 'd1', dosageForm: '10mg tablet', quantity: 30, instructions: 'Once daily at bedtime' },
        { drugId: 'd5', dosageForm: '10mg tablet', quantity: 30, instructions: 'Once daily in the morning' },
      ]
    },
  ],

  stats: {
    totalHospitals: 56,
    activeUsers: 12480,
    pharmacyPartners: 206,
    activeLCDAs: 8,
    drugSearchesToday: 342,
    appointmentsToday: 128,
    nhiaClaimsWeek: 894,
    mrr: 8.4,  // ₦M
  }
};

// ── Auth Helpers ────────────────────────────────────────────────────
function signToken(user) {
  return jwt.sign({ id: user.id, role: user.role, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
}
function authMiddleware(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorised' });
  try {
    req.user = jwt.verify(auth.slice(7), JWT_SECRET);
    next();
  } catch { res.status(401).json({ error: 'Token invalid or expired' }); }
}

// ── Health check ────────────────────────────────────────────────────
app.get('/api/health', (_, res) => res.json({ status: 'ok', service: 'MediSync HMS API', version: '4.0.0', timestamp: new Date().toISOString() }));

// ── Auth routes ─────────────────────────────────────────────────────
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
  const user = db.users.find(u => u.email.toLowerCase() === email.toLowerCase());
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });
  const valid = await bcrypt.compare(password, user.password);
  if (!valid) return res.status(401).json({ error: 'Invalid credentials' });
  const { password: _, ...safeUser } = user;
  res.json({ token: signToken(user), user: safeUser });
});

app.post('/api/auth/register', async (req, res) => {
  const { name, email, password, lcda, plan = 'Standard' } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'Name, email and password required' });
  if (db.users.find(u => u.email === email)) return res.status(409).json({ error: 'Email already registered' });
  const user = { id: uuidv4(), name, email, password: await bcrypt.hash(password, 10), role: 'subscriber', lcda: lcda || 'Lagos Island', plan, joinedAt: new Date().toISOString().split('T')[0], active: true };
  db.users.push(user);
  const { password: _, ...safeUser } = user;
  res.status(201).json({ token: signToken(user), user: safeUser });
});

app.get('/api/auth/me', authMiddleware, (req, res) => {
  const user = db.users.find(u => u.id === req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  const { password: _, ...safeUser } = user;
  res.json(safeUser);
});

// ── Dashboard ───────────────────────────────────────────────────────
app.get('/api/dashboard/stats', authMiddleware, (req, res) => {
  const recentHospitals = db.hospitals.slice(0,3).map(h => ({ id:h.id, name:h.name, lcda:h.lcda, patients:h.patients, tier:h.tier }));
  const revenueData = {
    labels: ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],
    sideA:  [3.2, 4.1, 5.2, 6.8, 7.4, 8.4, 9.1, 10.2, 11.8, 13.4, 15.1, 17.2],
    sideB:  [0.1, 0.3, 0.8, 1.4, 2.1, 3.2, 4.8, 6.5, 8.2, 10.1, 12.4, 15.8],
    pharmacy:[0.0, 0.1, 0.2, 0.4, 0.7, 1.1, 1.6, 2.3, 3.1, 4.0, 5.2, 6.7],
  };
  res.json({ ...db.stats, recentHospitals, revenueData });
});

// ── Hospitals ───────────────────────────────────────────────────────
app.get('/api/hospitals', authMiddleware, (req, res) => {
  const { lcda, lga, tier, search } = req.query;
  let hospitals = [...db.hospitals];
  if (lcda) hospitals = hospitals.filter(h => h.lcda.toLowerCase().includes(lcda.toLowerCase()));
  if (lga)  hospitals = hospitals.filter(h => h.lga.toLowerCase().includes(lga.toLowerCase()));
  if (tier) hospitals = hospitals.filter(h => h.tier === tier);
  if (search) hospitals = hospitals.filter(h => h.name.toLowerCase().includes(search.toLowerCase()) || h.address.toLowerCase().includes(search.toLowerCase()));
  res.json({ hospitals, total: hospitals.length });
});

app.get('/api/hospitals/:id', authMiddleware, (req, res) => {
  const hospital = db.hospitals.find(h => h.id === req.params.id);
  if (!hospital) return res.status(404).json({ error: 'Hospital not found' });
  res.json(hospital);
});

// ── Pharmacies ──────────────────────────────────────────────────────
app.get('/api/pharmacies', authMiddleware, (req, res) => {
  const { lcda, openNow } = req.query;
  let pharmacies = [...db.pharmacies];
  if (lcda) pharmacies = pharmacies.filter(p => p.lcda.toLowerCase().includes(lcda.toLowerCase()));
  if (openNow === 'true') pharmacies = pharmacies.filter(p => p.openNow);
  res.json({ pharmacies, total: pharmacies.length });
});

// ── Drug Search ─────────────────────────────────────────────────────
app.get('/api/drugs/search', authMiddleware, (req, res) => {
  const { q = '', lcda = '', prescriptionId } = req.query;
  if (!q && !prescriptionId) return res.status(400).json({ error: 'Search query or prescriptionId required' });

  let matchedDrugs = db.drugs.filter(d =>
    d.name.toLowerCase().includes(q.toLowerCase()) ||
    d.genericName.toLowerCase().includes(q.toLowerCase()) ||
    d.category.toLowerCase().includes(q.toLowerCase())
  );

  const results = matchedDrugs.map(drug => {
    const inv = db.pharmacyInventory.filter(i => i[1] === drug.id);
    const availableAt = inv.map(([pharmacyId,,,unitPrice,stockQty,available]) => {
      const pharmacy = db.pharmacies.find(p => p.id === pharmacyId);
      if (!pharmacy) return null;
      if (lcda && !pharmacy.lcda.toLowerCase().includes(lcda.toLowerCase())) return null;
      return { pharmacyId, pharmacyName: pharmacy.name, lcda: pharmacy.lcda, address: pharmacy.address, tier: pharmacy.tier, unitPrice, stockQty, available, distance: pharmacy.distance, delivery: pharmacy.delivery, openNow: pharmacy.openNow };
    }).filter(Boolean).sort((a,b) => a.unitPrice - b.unitPrice);
    return { ...drug, availableAt };
  });

  res.json({ results, query: q, lcda, total: results.length });
});

// ── Appointments ────────────────────────────────────────────────────
app.get('/api/appointments', authMiddleware, (req, res) => {
  const userAppts = db.appointments.filter(a => a.userId === req.user.id || req.user.role === 'admin');
  const enriched = userAppts.map(a => ({
    ...a,
    hospital: db.hospitals.find(h => h.id === a.hospitalId)?.name,
    hospitalAddress: db.hospitals.find(h => h.id === a.hospitalId)?.address,
  }));
  res.json({ appointments: enriched, total: enriched.length });
});

app.post('/api/appointments', authMiddleware, (req, res) => {
  const { hospitalId, specialty, date, time, doctorName } = req.body;
  if (!hospitalId || !date || !time) return res.status(400).json({ error: 'hospitalId, date and time required' });
  const hospital = db.hospitals.find(h => h.id === hospitalId);
  if (!hospital) return res.status(404).json({ error: 'Hospital not found' });
  const appt = {
    id: uuidv4(), userId: req.user.id, hospitalId, doctorName: doctorName || 'TBC',
    specialty: specialty || 'General Medicine', date, time, status: 'upcoming',
    queueToken: `${hospital.name.split(' ')[0].substring(0,3).toUpperCase()}-${Math.floor(Math.random()*900)+100}`,
    createdAt: new Date().toISOString()
  };
  db.appointments.push(appt);
  res.status(201).json({ ...appt, hospital: hospital.name });
});

// ── Prescriptions ───────────────────────────────────────────────────
app.get('/api/prescriptions', authMiddleware, (req, res) => {
  const userRx = db.prescriptions.filter(p => p.userId === req.user.id || req.user.role === 'admin');
  const enriched = userRx.map(p => ({
    ...p,
    hospital: db.hospitals.find(h => h.id === p.hospitalId)?.name,
    drugs: p.drugs.map(d => ({
      ...d,
      drug: db.drugs.find(dr => dr.id === d.drugId)
    }))
  }));
  res.json({ prescriptions: enriched });
});

app.post('/api/prescriptions/:id/search-drugs', authMiddleware, (req, res) => {
  const { lcda } = req.body;
  const prescription = db.prescriptions.find(p => p.id === req.params.id);
  if (!prescription) return res.status(404).json({ error: 'Prescription not found' });

  const results = prescription.drugs.map(rxDrug => {
    const drug = db.drugs.find(d => d.id === rxDrug.drugId);
    const inv = db.pharmacyInventory.filter(i => i[1] === rxDrug.drugId && i[2] === rxDrug.dosageForm);
    const availableAt = inv.map(([pharmacyId,,,unitPrice,stockQty,available]) => {
      const pharmacy = db.pharmacies.find(p => p.id === pharmacyId);
      if (!pharmacy) return null;
      if (lcda && !pharmacy.lcda.toLowerCase().includes(lcda.toLowerCase())) return null;
      return { pharmacyId, pharmacyName: pharmacy.name, lcda: pharmacy.lcda, tier: pharmacy.tier, unitPrice, totalCost: unitPrice * rxDrug.quantity, stockQty, available, distance: pharmacy.distance, delivery: pharmacy.delivery };
    }).filter(Boolean).sort((a,b) => a.unitPrice - b.unitPrice);
    return { rxDrug, drug, availableAt };
  });

  res.json({ prescriptionId: req.params.id, lcda, results });
});

// ── Users (admin) ───────────────────────────────────────────────────
app.get('/api/users/subscribers', authMiddleware, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
  const subs = db.users.filter(u => u.role === 'subscriber').map(u => { const { password: _, ...safe } = u; return safe; });
  res.json({ subscribers: subs, total: subs.length });
});

// ── LCDA list ───────────────────────────────────────────────────────
app.get('/api/lcda', (_, res) => {
  const lcdas = [
    { name:'Lagos Island', zone:'A', incomeProfile:'Very High' },
    { name:'Eti-Osa I', zone:'A', incomeProfile:'Very High' },
    { name:'Eti-Osa II', zone:'A', incomeProfile:'Very High' },
    { name:'Ibeju-Lekki', zone:'A', incomeProfile:'High' },
    { name:'Ajah', zone:'B', incomeProfile:'High' },
    { name:'Ikeja', zone:'B', incomeProfile:'High' },
    { name:'Ojodu', zone:'B', incomeProfile:'High' },
    { name:'Yaba', zone:'C', incomeProfile:'Mid' },
    { name:'Surulere', zone:'C', incomeProfile:'Mid' },
    { name:'Gbagada', zone:'C', incomeProfile:'Mid' },
    { name:'Mushin I', zone:'D', incomeProfile:'Mid-Low' },
    { name:'Mushin II', zone:'D', incomeProfile:'Mid-Low' },
    { name:'Alimosho I', zone:'D', incomeProfile:'Mid-Low' },
    { name:'Ikorodu', zone:'F', incomeProfile:'Low' },
    { name:'Epe', zone:'F', incomeProfile:'Low' },
    { name:'Badagry', zone:'F', incomeProfile:'Low' },
  ];
  res.json({ lcdas });
});

// ── 404 ─────────────────────────────────────────────────────────────
app.use((_, res) => res.status(404).json({ error: 'Endpoint not found' }));

app.listen(PORT, () => console.log(`✅ MediSync HMS API running on http://localhost:${PORT}`));
module.exports = app;
