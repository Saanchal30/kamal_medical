import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { getDb } from "./client";

let seedPromise: Promise<void> | null = null;

function futureDateISO(daysFromNow: number): string {
  const d = new Date(Date.now() + daysFromNow * 86400 * 1000);
  return d.toISOString().slice(0, 10);
}

async function runSeed(): Promise<void> {
  const db = await getDb();
  const now = new Date().toISOString();

  // Seed configured bootstrap admin user if missing
  const adminEmail = (
    process.env.ADMIN_BOOTSTRAP_EMAIL?.trim() || "admin@kamalmedical.local"
  ).toLowerCase();
  const existingAdmin = await db.queryOne<{ id: string }>(
    "SELECT id FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1",
    [adminEmail]
  );
  if (!existingAdmin) {
    const adminPass =
      process.env.ADMIN_BOOTSTRAP_PASSWORD?.trim() || "ChangeMe@Kamal2026";
    const adminHash = await bcrypt.hash(adminPass, 10);
    await db.execute(
      `INSERT INTO users (id, name, email, phone, password_hash, role, status, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        crypto.randomUUID(),
        "Prakash Vaya",
        adminEmail,
        "+91 99294 98821",
        adminHash,
        "ADMIN",
        "ACTIVE",
        now,
      ]
    );
  }

  // Seed store settings
  const defaultHomepageSections = JSON.stringify({
    hero: true,
    categories: true,
    banners: true,
    showcase: true,
    bestSellers: true,
    medicines: true,
    recent: true,
    aboutStore: true,
    trustStrip: true,
    ownerIntro: true,
  });

  const defaultSocialLinks = JSON.stringify({
    facebook: "",
    instagram: "",
    twitter: "",
    youtube: "",
  });

  const defaultHeroDesc =
    "Kamal Medical Store brings genuine medicines, daily healthcare essentials, vitamins, and personal care products together with dependable neighbourhood service and attentive customer assistance.";

  const existingSettings = await db.queryOne<{
    id: string;
    hero_heading: string | null;
    homepage_sections: string | null;
  }>("SELECT id, hero_heading, homepage_sections FROM store_settings WHERE id = 'default'");

  if (!existingSettings) {
    await db.execute(
      `INSERT INTO store_settings (
        id, store_name, tagline, logo_url, announcement_text,
        hero_badge, hero_heading, hero_description,
        owner_name, owner_role, owner_bio, owner_image_url, store_image_url,
        address_line, city_state_pin, phone, whatsapp_number, email,
        business_hours, map_embed_url, gstin, min_order_value,
        cod_enabled, store_pickup_enabled, online_payment_enabled, online_payment_label,
        delivery_fee, free_delivery_threshold, social_links, homepage_sections, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5,
        $6, $7, $8,
        $9, $10, $11, $12, $13,
        $14, $15, $16, $17, $18,
        $19, $20, $21, $22,
        $23, $24, $25, $26,
        $27, $28, $29, $30, $31
      )`,
      [
        "default",
        "Kamal Medical Store",
        "Your Trusted Neighbourhood & Online Pharmacy",
        "/images/logo/kamal-logo.svg",
        "Personal pharmacy assistance available • Genuine healthcare products • Currency: INR (₹)",
        "YOUR TRUSTED HEALTHCARE PARTNER",
        "Your Health, Our Priority.",
        defaultHeroDesc,
        "Prakash Vaya",
        "Proprietor, Kamal Medical Store",
        "At Kamal Medical Store, we believe that healthcare should be accessible, reliable, and convenient. Every customer deserves attentive personal guidance and genuine healthcare essentials for their family.",
        "/images/owner/owner-portrait.svg",
        "/images/store/kamal-medical-store.svg",
        "Opp. Gulab Singh Shaktawat Hospital",
        "Bhinder (Raj.) - 313603",
        "+91 99294 98821",
        "919929498821",
        "princevaya02@gmail.com",
        "Monday – Saturday: 9:00 AM – 9:30 PM | Sunday: 10:00 AM – 2:00 PM",
        "",
        "",
        0,
        true,
        true,
        false,
        "Online Payment (Configure Payment Gateway in Admin)",
        0,
        0,
        defaultSocialLinks,
        defaultHomepageSections,
        now,
      ]
    );
  } else if (
    !existingSettings.hero_heading ||
    existingSettings.homepage_sections === "{}"
  ) {
    await db.execute(
      `UPDATE store_settings SET
        hero_badge = COALESCE(NULLIF(hero_badge, ''), $1),
        hero_heading = COALESCE(NULLIF(hero_heading, ''), $2),
        hero_description = COALESCE(NULLIF(hero_description, ''), $3),
        homepage_sections = CASE WHEN homepage_sections IS NULL OR homepage_sections = '{}' THEN $4 ELSE homepage_sections END
       WHERE id = 'default'`,
      [
        "YOUR TRUSTED HEALTHCARE PARTNER",
        "Your Health, Our Priority.",
        defaultHeroDesc,
        defaultHomepageSections,
      ]
    );
  }

  // Seed default suppliers if empty
  const existingSupp = await db.queryOne<{ count: number | string }>(
    "SELECT COUNT(*) as count FROM suppliers"
  );
  if (Number(existingSupp?.count ?? 0) === 0) {
    await db.execute(
      `INSERT INTO suppliers (id, name, contact_person, phone, email, address, gstin, notes, is_active, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        "sup-1",
        "Sample Pharma Distributors",
        "Rajesh Sharma",
        "+91 98000 11122",
        "orders@samplepharma.example",
        "Wholesale Medicine Market",
        "",
        "Sample wholesale supplier entry — replace with your actual distributors.",
        true,
        now,
      ]
    );
  }

  // Check if categories already seeded
  const existingCat = await db.queryOne<{ count: number | string }>(
    "SELECT COUNT(*) as count FROM categories"
  );
  const catCount = Number(existingCat?.count ?? 0);

  if (catCount === 0) {
    const categories = [
      {
        id: "cat-medicines",
        name: "Medicines",
        slug: "medicines",
        description: "Prescription and over-the-counter medicines (sample catalog).",
        iconName: "Pill",
        displayOrder: 1,
      },
      {
        id: "cat-baby-care",
        name: "Baby Care",
        slug: "baby-care",
        description: "Gentle daily care essentials for infants and toddlers.",
        iconName: "Baby",
        displayOrder: 2,
      },
      {
        id: "cat-personal-care",
        name: "Personal Care",
        slug: "personal-care",
        description: "Daily hygiene, oral care, and personal wellness products.",
        iconName: "Sparkles",
        displayOrder: 3,
      },
      {
        id: "cat-vitamins",
        name: "Vitamins & Supplements",
        slug: "vitamins-supplements",
        description: "Daily vitamins, minerals, and wellness supplements.",
        iconName: "HeartPulse",
        displayOrder: 4,
      },
      {
        id: "cat-devices",
        name: "Health Devices",
        slug: "health-devices",
        description: "Home monitoring instruments and healthcare devices.",
        iconName: "Activity",
        displayOrder: 5,
      },
      {
        id: "cat-nutrition",
        name: "Nutrition",
        slug: "nutrition",
        description: "Nutritional drinks and balanced dietary support.",
        iconName: "Apple",
        displayOrder: 6,
      },
      {
        id: "cat-skincare",
        name: "Skin Care",
        slug: "skin-care",
        description: "Dermatology-inspired moisturizers, cleansers, and sun protection.",
        iconName: "Droplets",
        displayOrder: 7,
      },
      {
        id: "cat-first-aid",
        name: "First Aid",
        slug: "first-aid",
        description: "Bandages, antiseptics, and emergency first-aid kits.",
        iconName: "Cross",
        displayOrder: 8,
      },
    ];

    for (const cat of categories) {
      await db.execute(
        `INSERT INTO categories (id, name, slug, description, icon_name, image_url, display_order, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          cat.id,
          cat.name,
          cat.slug,
          cat.description,
          cat.iconName,
          `/images/categories/${cat.slug}.svg`,
          cat.displayOrder,
          true,
        ]
      );
    }

    const products = [
      {
        id: "prod-paracetamol-500",
        sku: "KMS-MED-001",
        name: "Paracetamol 500mg Tablets (Sample)",
        genericName: "Paracetamol",
        slug: "paracetamol-500mg-tablets-sample",
        brand: "SampleMed Pharma",
        manufacturer: "SampleMed Formulations Ltd.",
        categoryId: "cat-medicines",
        description:
          "Sample catalog entry representing standard fever and mild pain-relief tablets. Replace with verified store inventory, exact manufacturer packaging, and batch pricing via Admin.",
        composition: "Sample Reference: Paracetamol IP 500mg",
        strength: "500mg",
        dosageForm: "Tablets",
        packSize: "Strip of 15 Tablets",
        usageInfo: "Refer to actual pack insert or registered medical practitioner guidance.",
        purchasePrice: 20,
        mrp: 32,
        price: 28,
        gstPercent: 12,
        stock: 120,
        minStockAlert: 15,
        requiresPrescription: false,
        isPopular: true,
        isBestseller: true,
        isFeatured: true,
        imageUrl: "/images/products/medicine-strip.svg",
        expiryDays: 420,
      },
      {
        id: "prod-amoxicillin-500",
        sku: "KMS-MED-002",
        name: "Amoxicillin 500mg Capsules (Sample Rx)",
        genericName: "Amoxicillin",
        slug: "amoxicillin-500mg-capsules-sample-rx",
        brand: "CarePlus Labs",
        manufacturer: "CarePlus Pharmaceuticals",
        categoryId: "cat-medicines",
        description:
          "Sample prescription-only antibiotic capsule listing. A valid registered medical practitioner's prescription upload is mandatory before order verification and dispatch.",
        composition: "Sample Reference: Amoxicillin Trihydrate IP 500mg",
        strength: "500mg",
        dosageForm: "Capsules",
        packSize: "Strip of 10 Capsules",
        usageInfo: "Prescription-only item. Dispensed strictly against valid prescription.",
        purchasePrice: 72,
        mrp: 110,
        price: 95,
        gstPercent: 12,
        stock: 45,
        minStockAlert: 10,
        requiresPrescription: true,
        isPopular: true,
        isBestseller: false,
        isFeatured: true,
        imageUrl: "/images/products/rx-capsule-box.svg",
        expiryDays: 360,
      },
      {
        id: "prod-cetirizine-10",
        sku: "KMS-MED-003",
        name: "Cetirizine 10mg Tablets (Sample)",
        genericName: "Cetirizine Hydrochloride",
        slug: "cetirizine-10mg-tablets-sample",
        brand: "MedLife Generics",
        manufacturer: "MedLife Generics Pvt. Ltd.",
        categoryId: "cat-medicines",
        description:
          "Sample catalog listing for antihistamine tablets. Always check actual packaging and consult a pharmacist or physician when unsure.",
        composition: "Sample Reference: Cetirizine Hydrochloride IP 10mg",
        strength: "10mg",
        dosageForm: "Tablets",
        packSize: "Strip of 10 Tablets",
        usageInfo: "Refer to printed label on the physical strip.",
        purchasePrice: 24,
        mrp: 42,
        price: 35,
        gstPercent: 12,
        stock: 85,
        minStockAlert: 15,
        requiresPrescription: false,
        isPopular: false,
        isBestseller: true,
        isFeatured: false,
        imageUrl: "/images/products/medicine-strip.svg",
        expiryDays: 390,
      },
      {
        id: "prod-azithromycin-500",
        sku: "KMS-MED-004",
        name: "Azithromycin 500mg Tablets (Sample Rx)",
        genericName: "Azithromycin",
        slug: "azithromycin-500mg-tablets-sample-rx",
        brand: "CarePlus Labs",
        manufacturer: "CarePlus Pharmaceuticals",
        categoryId: "cat-medicines",
        description:
          "Sample prescription-only medicine entry demonstrating Rx verification workflow. Orders containing this item require prescription upload and pharmacist review.",
        composition: "Sample Reference: Azithromycin IP 500mg",
        strength: "500mg",
        dosageForm: "Tablets",
        packSize: "Strip of 5 Tablets",
        usageInfo: "Prescription-only item. Dispensed strictly against valid prescription.",
        purchasePrice: 88,
        mrp: 132,
        price: 118,
        gstPercent: 12,
        stock: 36,
        minStockAlert: 10,
        requiresPrescription: true,
        isPopular: false,
        isBestseller: false,
        isFeatured: true,
        imageUrl: "/images/products/rx-capsule-box.svg",
        expiryDays: 280,
      },
      {
        id: "prod-ors-pack",
        sku: "KMS-MED-005",
        name: "Oral Rehydration Salts Sachet 21g (Sample)",
        genericName: "Electrolytes WHO ORS",
        slug: "oral-rehydration-salts-sachet-sample",
        brand: "HydrateCare",
        manufacturer: "HydrateCare Remedies",
        categoryId: "cat-medicines",
        description:
          "Sample oral rehydration electrolyte powder sachet for everyday hydration support.",
        composition: "Sample Reference: WHO Formula ORS Electrolytes",
        strength: "21g",
        dosageForm: "Powder Sachet",
        packSize: "21g Single Sachet",
        usageInfo: "Dissolve in clean drinking water as directed on packet.",
        purchasePrice: 15,
        mrp: 25,
        price: 22,
        gstPercent: 12,
        stock: 150,
        minStockAlert: 20,
        requiresPrescription: false,
        isPopular: true,
        isBestseller: false,
        isFeatured: true,
        imageUrl: "/images/products/syrup-bottle.svg",
        expiryDays: 450,
      },
      {
        id: "prod-vit-c-500",
        sku: "KMS-VIT-001",
        name: "Vitamin C 500mg Chewable Tablets (Sample)",
        genericName: "Ascorbic Acid",
        slug: "vitamin-c-500mg-chewable-sample",
        brand: "NutriWell India",
        manufacturer: "NutriWell Healthcare",
        categoryId: "cat-vitamins",
        description:
          "Sample daily Vitamin C supplement entry with citrus flavor. Update MRP, stock, and product photography from Admin.",
        composition: "Sample Reference: Ascorbic Acid 500mg",
        strength: "500mg",
        dosageForm: "Chewable Tablets",
        packSize: "Bottle of 60 Tablets",
        usageInfo: null,
        purchasePrice: 105,
        mrp: 180,
        price: 145,
        gstPercent: 18,
        stock: 70,
        minStockAlert: 10,
        requiresPrescription: false,
        isPopular: true,
        isBestseller: true,
        isFeatured: true,
        imageUrl: "/images/products/vitamin-bottle.svg",
        expiryDays: 340,
      },
      {
        id: "prod-vit-d3",
        sku: "KMS-VIT-002",
        name: "Vitamin D3 60000 IU Softgels (Sample)",
        genericName: "Cholecalciferol",
        slug: "vitamin-d3-60000-iu-softgels-sample",
        brand: "SunVita Labs",
        manufacturer: "SunVita Nutraceuticals",
        categoryId: "cat-vitamins",
        description:
          "Sample Vitamin D3 softgel capsule pack. Consult a healthcare professional regarding suitability and schedule.",
        composition: "Sample Reference: Cholecalciferol 60000 IU",
        strength: "60000 IU",
        dosageForm: "Softgel Capsules",
        packSize: "Strip of 4 Softgels",
        usageInfo: null,
        purchasePrice: 140,
        mrp: 240,
        price: 195,
        gstPercent: 18,
        stock: 60,
        minStockAlert: 10,
        requiresPrescription: false,
        isPopular: true,
        isBestseller: false,
        isFeatured: true,
        imageUrl: "/images/products/vitamin-bottle.svg",
        expiryDays: 320,
      },
      {
        id: "prod-multivitamin-zinc",
        sku: "KMS-VIT-003",
        name: "Daily Multivitamin & Zinc Capsules (Sample)",
        genericName: "Multivitamin + Zinc",
        slug: "daily-multivitamin-zinc-capsules-sample",
        brand: "NutriWell India",
        manufacturer: "NutriWell Healthcare",
        categoryId: "cat-vitamins",
        description: "Sample daily multivitamin and mineral supplement bottle for adults.",
        composition: "Sample Reference: Essential Vitamins + Zinc",
        strength: null,
        dosageForm: "Capsules",
        packSize: "Bottle of 30 Capsules",
        usageInfo: null,
        purchasePrice: 230,
        mrp: 399,
        price: 320,
        gstPercent: 18,
        stock: 55,
        minStockAlert: 10,
        requiresPrescription: false,
        isPopular: false,
        isBestseller: true,
        isFeatured: false,
        imageUrl: "/images/products/supplement-jar.svg",
        expiryDays: 365,
      },
      {
        id: "prod-calcium-d3",
        sku: "KMS-VIT-004",
        name: "Calcium + Vitamin D3 Tablets (Sample)",
        genericName: "Calcium Carbonate + Vitamin D3",
        slug: "calcium-vitamin-d3-tablets-sample",
        brand: "BoneCare Formulations",
        manufacturer: "BoneCare Formulations",
        categoryId: "cat-vitamins",
        description: "Sample calcium and vitamin D3 nutritional tablet pack.",
        composition: "Sample Reference: Elemental Calcium 500mg + D3",
        strength: "500mg",
        dosageForm: "Tablets",
        packSize: "Bottle of 30 Tablets",
        usageInfo: null,
        purchasePrice: 150,
        mrp: 260,
        price: 210,
        gstPercent: 18,
        stock: 48,
        minStockAlert: 10,
        requiresPrescription: false,
        isPopular: false,
        isBestseller: false,
        isFeatured: true,
        imageUrl: "/images/products/vitamin-bottle.svg",
        expiryDays: 300,
      },
      {
        id: "prod-antiseptic-500",
        sku: "KMS-PER-001",
        name: "Antiseptic Hygiene Liquid 500ml (Sample)",
        genericName: "Chloroxylenol Solution",
        slug: "antiseptic-hygiene-liquid-500ml-sample",
        brand: "ShieldCare",
        manufacturer: "ShieldCare Hygiene",
        categoryId: "cat-personal-care",
        description:
          "Sample antiseptic liquid bottle for household hygiene and minor wound cleansing.",
        composition: "Sample Reference: Chloroxylenol Solution",
        strength: "500ml",
        dosageForm: "Liquid",
        packSize: "500ml Bottle",
        usageInfo: null,
        purchasePrice: 135,
        mrp: 210,
        price: 185,
        gstPercent: 18,
        stock: 90,
        minStockAlert: 12,
        requiresPrescription: false,
        isPopular: true,
        isBestseller: true,
        isFeatured: true,
        imageUrl: "/images/products/syrup-bottle.svg",
        expiryDays: 500,
      },
      {
        id: "prod-handwash-750",
        sku: "KMS-PER-002",
        name: "Moisturizing Hand Wash Pump 500ml (Sample)",
        genericName: null,
        slug: "moisturizing-hand-wash-pump-sample",
        brand: "CleanHands",
        manufacturer: "CleanHands Care",
        categoryId: "cat-personal-care",
        description:
          "Sample gentle moisturizing hand wash dispenser for daily home hygiene.",
        composition: null,
        strength: null,
        dosageForm: "Liquid Wash",
        packSize: "500ml Pump Bottle",
        usageInfo: null,
        purchasePrice: 120,
        mrp: 195,
        price: 165,
        gstPercent: 18,
        stock: 75,
        minStockAlert: 10,
        requiresPrescription: false,
        isPopular: false,
        isBestseller: false,
        isFeatured: true,
        imageUrl: "/images/products/pump-dispenser.svg",
        expiryDays: 540,
      },
      {
        id: "prod-herbal-toothpaste",
        sku: "KMS-PER-003",
        name: "Daily Gentle Oral Care Paste 150g (Sample)",
        genericName: null,
        slug: "daily-gentle-oral-care-paste-sample",
        brand: "PureSmile",
        manufacturer: "PureSmile Consumer",
        categoryId: "cat-personal-care",
        description: "Sample daily oral care toothpaste tube for family dental hygiene.",
        composition: null,
        strength: null,
        dosageForm: "Paste",
        packSize: "150g Tube",
        usageInfo: null,
        purchasePrice: 80,
        mrp: 130,
        price: 110,
        gstPercent: 18,
        stock: 64,
        minStockAlert: 10,
        requiresPrescription: false,
        isPopular: false,
        isBestseller: true,
        isFeatured: false,
        imageUrl: "/images/products/cream-tube.svg",
        expiryDays: 480,
      },
      {
        id: "prod-baby-wash",
        sku: "KMS-BAB-001",
        name: "Mild Tear-Free Baby Wash 400ml (Sample)",
        genericName: null,
        slug: "mild-tear-free-baby-wash-sample",
        brand: "LittleCare",
        manufacturer: "LittleCare Essentials",
        categoryId: "cat-baby-care",
        description: "Sample mild pH-balanced baby bath wash bottle.",
        composition: null,
        strength: null,
        dosageForm: "Lotion / Wash",
        packSize: "400ml Pump Bottle",
        usageInfo: null,
        purchasePrice: 205,
        mrp: 340,
        price: 280,
        gstPercent: 18,
        stock: 42,
        minStockAlert: 8,
        requiresPrescription: false,
        isPopular: true,
        isBestseller: false,
        isFeatured: true,
        imageUrl: "/images/products/pump-dispenser.svg",
        expiryDays: 420,
      },
      {
        id: "prod-baby-rash-cream",
        sku: "KMS-BAB-002",
        name: "Soothing Baby Barrier Cream 100g (Sample)",
        genericName: null,
        slug: "soothing-baby-barrier-cream-sample",
        brand: "LittleCare",
        manufacturer: "LittleCare Essentials",
        categoryId: "cat-baby-care",
        description: "Sample soothing diaper area barrier cream tube.",
        composition: null,
        strength: null,
        dosageForm: "Cream",
        packSize: "100g Tube",
        usageInfo: null,
        purchasePrice: 138,
        mrp: 225,
        price: 190,
        gstPercent: 18,
        stock: 50,
        minStockAlert: 10,
        requiresPrescription: false,
        isPopular: false,
        isBestseller: false,
        isFeatured: false,
        imageUrl: "/images/products/cream-tube.svg",
        expiryDays: 400,
      },
      {
        id: "prod-bp-monitor",
        sku: "KMS-DEV-001",
        name: "Digital Upper Arm BP Monitor (Sample)",
        genericName: null,
        slug: "digital-upper-arm-bp-monitor-sample",
        brand: "AccuCheck Care",
        manufacturer: "AccuCheck Devices",
        categoryId: "cat-devices",
        description:
          "Sample digital automatic blood pressure monitoring device with wide-range cuff.",
        composition: null,
        strength: null,
        dosageForm: "Medical Device",
        packSize: "1 Unit with Cuff",
        usageInfo: null,
        purchasePrice: 1450,
        mrp: 2450,
        price: 1890,
        gstPercent: 12,
        stock: 18,
        minStockAlert: 5,
        requiresPrescription: false,
        isPopular: true,
        isBestseller: true,
        isFeatured: true,
        imageUrl: "/images/products/bp-monitor.svg",
        expiryDays: 1095,
      },
      {
        id: "prod-thermometer",
        sku: "KMS-DEV-002",
        name: "Digital Forehead Thermometer (Sample)",
        genericName: null,
        slug: "digital-forehead-thermometer-sample",
        brand: "AccuCheck Care",
        manufacturer: "AccuCheck Devices",
        categoryId: "cat-devices",
        description:
          "Sample non-contact digital thermometer for quick household temperature checks.",
        composition: null,
        strength: null,
        dosageForm: "Medical Device",
        packSize: "1 Unit",
        usageInfo: null,
        purchasePrice: 880,
        mrp: 1499,
        price: 1150,
        gstPercent: 12,
        stock: 22,
        minStockAlert: 5,
        requiresPrescription: false,
        isPopular: false,
        isBestseller: true,
        isFeatured: true,
        imageUrl: "/images/products/bp-monitor.svg",
        expiryDays: 1095,
      },
      {
        id: "prod-protein-powder",
        sku: "KMS-NUT-001",
        name: "Balanced Protein & Fiber Powder 400g (Sample)",
        genericName: null,
        slug: "balanced-protein-fiber-powder-sample",
        brand: "VitaBalance",
        manufacturer: "VitaBalance Nutrition",
        categoryId: "cat-nutrition",
        description: "Sample balanced nutritional protein and dietary fiber jar.",
        composition: null,
        strength: "400g",
        dosageForm: "Powder",
        packSize: "400g Jar",
        usageInfo: null,
        purchasePrice: 410,
        mrp: 650,
        price: 540,
        gstPercent: 18,
        stock: 30,
        minStockAlert: 8,
        requiresPrescription: false,
        isPopular: false,
        isBestseller: false,
        isFeatured: true,
        imageUrl: "/images/products/supplement-jar.svg",
        expiryDays: 330,
      },
      {
        id: "prod-sunscreen-spf50",
        sku: "KMS-SKN-001",
        name: "SPF 50 Matte Daily Sunscreen 50g (Sample)",
        genericName: null,
        slug: "spf-50-matte-daily-sunscreen-sample",
        brand: "DermaSafe",
        manufacturer: "DermaSafe Skincare",
        categoryId: "cat-skincare",
        description: "Sample lightweight daily sunscreen gel cream for outdoor protection.",
        composition: null,
        strength: "SPF 50",
        dosageForm: "Gel Cream",
        packSize: "50g Tube",
        usageInfo: null,
        purchasePrice: 280,
        mrp: 450,
        price: 385,
        gstPercent: 18,
        stock: 40,
        minStockAlert: 8,
        requiresPrescription: false,
        isPopular: true,
        isBestseller: false,
        isFeatured: false,
        imageUrl: "/images/products/cream-tube.svg",
        expiryDays: 380,
      },
      {
        id: "prod-ceramide-lotion",
        sku: "KMS-SKN-002",
        name: "Hydrating Barrier Skin Lotion 200ml (Sample)",
        genericName: null,
        slug: "hydrating-barrier-skin-lotion-sample",
        brand: "DermaSafe",
        manufacturer: "DermaSafe Skincare",
        categoryId: "cat-skincare",
        description: "Sample fragrance-free moisturizing lotion for dry and sensitive skin.",
        composition: null,
        strength: null,
        dosageForm: "Lotion",
        packSize: "200ml Pump Bottle",
        usageInfo: null,
        purchasePrice: 310,
        mrp: 495,
        price: 420,
        gstPercent: 18,
        stock: 35,
        minStockAlert: 8,
        requiresPrescription: false,
        isPopular: false,
        isBestseller: false,
        isFeatured: true,
        imageUrl: "/images/products/pump-dispenser.svg",
        expiryDays: 400,
      },
      {
        id: "prod-first-aid-kit",
        sku: "KMS-FAD-001",
        name: "Compact Family First Aid Kit (Sample)",
        genericName: null,
        slug: "compact-family-first-aid-kit-sample",
        brand: "SafeAid",
        manufacturer: "SafeAid Medical Supplies",
        categoryId: "cat-first-aid",
        description:
          "Sample 24-piece essential home and travel first-aid box with gauze, adhesive strips, and antiseptic wipes.",
        composition: null,
        strength: null,
        dosageForm: "Kit",
        packSize: "24-Piece Box",
        usageInfo: null,
        purchasePrice: 260,
        mrp: 425,
        price: 350,
        gstPercent: 12,
        stock: 28,
        minStockAlert: 6,
        requiresPrescription: false,
        isPopular: true,
        isBestseller: true,
        isFeatured: true,
        imageUrl: "/images/products/first-aid-box.svg",
        expiryDays: 730,
      },
    ];

    for (let i = 0; i < products.length; i++) {
      const p = products[i];
      const createdAt = new Date(Date.now() - i * 3600 * 1000).toISOString();
      const discountPercent =
        p.mrp > p.price ? Math.round(((p.mrp - p.price) / p.mrp) * 10000) / 100 : 0;

      await db.execute(
        `INSERT INTO products (
          id, sku, name, generic_name, slug, brand, manufacturer, category_id,
          description, composition, strength, dosage_form, pack_size, usage_info,
          purchase_price, mrp, price, discount_percent, gst_percent, stock, min_stock_alert,
          requires_prescription, is_popular, is_bestseller, is_featured, show_on_homepage, is_active,
          image_url, gallery_urls, is_sample_data, created_at, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8,
          $9, $10, $11, $12, $13, $14,
          $15, $16, $17, $18, $19, $20, $21,
          $22, $23, $24, $25, $26, $27,
          $28, $29, $30, $31, $32
        )`,
        [
          p.id,
          p.sku,
          p.name,
          p.genericName,
          p.slug,
          p.brand,
          p.manufacturer,
          p.categoryId,
          p.description,
          p.composition,
          p.strength,
          p.dosageForm,
          p.packSize,
          p.usageInfo,
          p.purchasePrice,
          p.mrp,
          p.price,
          discountPercent,
          p.gstPercent,
          p.stock,
          p.minStockAlert,
          p.requiresPrescription,
          p.isPopular,
          p.isBestseller,
          p.isFeatured,
          true,
          true,
          p.imageUrl,
          JSON.stringify([p.imageUrl]),
          true,
          createdAt,
          createdAt,
        ]
      );

      // Seed initial product batch per product
      const batchId = `batch-${p.id}`;
      await db.execute(
        `INSERT INTO product_batches (
          id, product_id, supplier_id, batch_number, expiry_date, purchase_price,
          quantity_received, quantity_available, received_at, notes, is_active
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          batchId,
          p.id,
          "sup-1",
          `B-${p.sku.replace("KMS-", "")}-26`,
          futureDateISO(p.expiryDays),
          p.purchasePrice,
          p.stock,
          p.stock,
          createdAt,
          "Initial sample batch",
          true,
        ]
      );
    }

    const banners = [
      {
        id: "ban-1",
        slot: "grid_1",
        badge: "Everyday Care",
        title: "Your Everyday Healthcare Essentials",
        subtitle: "Medicines, daily relief & trusted essentials",
        ctaLabel: "Shop Now",
        ctaHref: "/shop?category=medicines",
        imageUrl: "/images/banners/banner-essentials.svg",
        bgTone: "amber",
        displayOrder: 1,
      },
      {
        id: "ban-2",
        slot: "grid_2",
        badge: "Daily Wellness",
        title: "Vitamins & Supplements",
        subtitle: "Nutritional support for every routine",
        ctaLabel: "Explore Products",
        ctaHref: "/shop?category=vitamins-supplements",
        imageUrl: "/images/banners/banner-vitamins.svg",
        bgTone: "blue",
        displayOrder: 2,
      },
      {
        id: "ban-3",
        slot: "grid_3",
        badge: "Hygiene & Skin",
        title: "Personal Care Essentials",
        subtitle: "Daily hygiene, oral & gentle care",
        ctaLabel: "Discover More",
        ctaHref: "/shop?category=personal-care",
        imageUrl: "/images/banners/banner-personal-care.svg",
        bgTone: "green",
        displayOrder: 3,
      },
      {
        id: "ban-4",
        slot: "grid_4",
        badge: "Family Health",
        title: "Healthcare Products for Your Family",
        subtitle: "Monitoring devices, baby care & first aid",
        ctaLabel: "Shop Now",
        ctaHref: "/shop?category=health-devices",
        imageUrl: "/images/banners/banner-family-care.svg",
        bgTone: "lavender",
        displayOrder: 4,
      },
      {
        id: "ban-mid",
        slot: "mid_strip",
        badge: "Personal Assistance",
        title: "Have a prescription or looking for specific healthcare items?",
        subtitle:
          "Reach out to Kamal Medical Store directly for personal customer assistance.",
        ctaLabel: "Contact Us",
        ctaHref: "/contact",
        imageUrl: "/images/banners/banner-mid-strip.svg",
        bgTone: "blue",
        displayOrder: 5,
      },
    ];

    for (const b of banners) {
      await db.execute(
        `INSERT INTO banners (id, slot, badge, title, subtitle, cta_label, cta_href, image_url, bg_tone, display_order, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          b.id,
          b.slot,
          b.badge,
          b.title,
          b.subtitle,
          b.ctaLabel,
          b.ctaHref,
          b.imageUrl,
          b.bgTone,
          b.displayOrder,
          true,
        ]
      );
    }
  } else {
    // Backfill batches for existing databases that upgraded from v1 without batches
    const batchCountRow = await db.queryOne<{ count: number | string }>(
      "SELECT COUNT(*) as count FROM product_batches"
    );
    if (Number(batchCountRow?.count ?? 0) === 0) {
      const existingProducts = await db.query<{
        id: string;
        sku: string;
        stock: number;
        purchase_price: number | null;
      }>("SELECT id, sku, stock, purchase_price FROM products");
      for (const ep of existingProducts) {
        await db.execute(
          `INSERT INTO product_batches (
            id, product_id, supplier_id, batch_number, expiry_date, purchase_price,
            quantity_received, quantity_available, received_at, notes, is_active
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
          [
            `batch-${ep.id}`,
            ep.id,
            "sup-1",
            `B-${ep.sku.replace("KMS-", "")}-26`,
            futureDateISO(365),
            ep.purchase_price,
            Number(ep.stock),
            Number(ep.stock),
            now,
            "Migrated initial batch",
            true,
          ]
        );
      }
    }
  }
}

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}
