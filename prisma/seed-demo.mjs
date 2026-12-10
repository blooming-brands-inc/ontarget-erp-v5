/**
 * Seeds the public read-only demo tenant.
 *
 * Run with `npm run seed:demo` against the database you want the demo on. The
 * script is idempotent: it deletes the previous demo tenant (matched by slug)
 * and its @demo.ontargetbrands.com accounts, then rebuilds them, so re-running
 * it resets a demo that visitors have clicked around in.
 *
 * The accounts it creates are the same ones lib/demo.ts defines, and the demo
 * read-only guard keys off the email domain. Change the domain in one place and
 * the other will not match, so keep both in sync.
 */

import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import nextEnv from "@next/env";

const { loadEnvConfig } = nextEnv;

// `node prisma/seed-demo.mjs` does not read .env files by itself, so a normal
// checkout failed with "Environment variable not found: DATABASE_URL" even
// though .env.local was filled in. Load the same files Next.js loads, in the
// same order (.env.local wins in development).
loadEnvConfig(process.cwd());

const db = new PrismaClient();

const DEMO_DOMAIN = "demo.ontargetbrands.com";
const DEMO_SLUG = "demo";
const DEMO_PASSWORD = "DemoAccess2026!";

const daysAgo = (days) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(9, 0, 0, 0);
  return d;
};
const daysAhead = (days) => daysAgo(-days);

async function main() {
  console.log("Seeding demo tenant…");

  // Idempotency: drop the previous demo tenant and its accounts.
  const removedCompanies = await db.company.deleteMany({
    where: { slug: DEMO_SLUG },
  });
  const removedUsers = await db.user.deleteMany({
    where: { email: { endsWith: `@${DEMO_DOMAIN}` } },
  });
  if (removedCompanies.count || removedUsers.count) {
    console.log(
      `  reset: removed ${removedCompanies.count} company, ${removedUsers.count} accounts`
    );
  }

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  // ---------------------------------------------------------------- accounts
  const mkUser = (name, local, role, plan) =>
    db.user.create({
      data: {
        name,
        email: `${local}@${DEMO_DOMAIN}`,
        password: passwordHash,
        role,
        plan,
        emailVerified: new Date(),
        isActive: true,
      },
    });

  const admin = await mkUser("Marcus Bell", "admin", "ADMIN", "ERP_CUSTOMER");
  const manager = await mkUser(
    "Priya Nandakumar",
    "manager",
    "MANAGER",
    "COMPANY_STAFF"
  );
  const tech = await mkUser("Luis Ferreira", "staff", "STAFF", "COMPANY_STAFF");

  // ---------------------------------------------------------------- company
  const company = await db.company.create({
    data: {
      name: "Ironbridge Mechanical",
      slogan: "Commercial HVAC, refrigeration and building automation.",
      description:
        "Ironbridge Mechanical is a commercial mechanical contractor serving Lowell, Boston and the Merrimack Valley. We install and maintain rooftop units, refrigeration racks, hydronic systems and building automation for hospitals, schools, property managers and grocery chains. Service contracts, quoted installs and customer deposits all run through OnTarget ERP.",
      industry: "CONSTRUCTION",
      website: "https://ironbridgemechanical.example.com",
      phone: "+1 978 555 0142",
      email: "office@ironbridgemechanical.example.com",
      salesEmail: "estimating@ironbridgemechanical.example.com",
      supportEmail: "service@ironbridgemechanical.example.com",
      isRoot: false,
      isActive: true,
      slug: DEMO_SLUG,
      storeTheme: "default",
      isStoreEnabled: false,
      addressLine1: "78 Phoenix Avenue",
      city: "Lowell",
      state: "MA",
      country: "United States",
      countryCode: "US",
      postalCode: "01852",
      latitude: 42.6334,
      longitude: -71.3162,
      ownerId: admin.id,
      storageUsedGB: 12.4,
    },
  });

  const locations = [
    {
      name: "Lowell HQ",
      type: "HEADQUARTERS",
      isMain: true,
      addressLine1: "78 Phoenix Avenue",
      city: "Lowell",
      state: "MA",
      country: "United States",
      postalCode: "01852",
      latitude: 42.6334,
      longitude: -71.3162,
      phone: "+1 978 555 0142",
      email: "office@ironbridgemechanical.example.com",
      hours: "Mon–Fri 7:00–17:00 · 24/7 emergency dispatch",
    },
    {
      name: "Boston Service Branch",
      type: "BRANCH",
      isMain: false,
      addressLine1: "12 Drydock Avenue",
      city: "Boston",
      state: "MA",
      country: "United States",
      postalCode: "02210",
      latitude: 42.3467,
      longitude: -71.0437,
      phone: "+1 617 555 0198",
      email: "boston@ironbridgemechanical.example.com",
      hours: "Mon–Fri 6:00–16:00",
    },
  ];
  for (const location of locations) {
    await db.companyLocation.create({ data: { ...location, companyId: company.id } });
  }

  // ------------------------------------------------------------- memberships
  await db.companyMember.createMany({
    data: [
      { userId: admin.id, companyId: company.id, role: "ADMIN" },
      { userId: manager.id, companyId: company.id, role: "MANAGER" },
      { userId: tech.id, companyId: company.id, role: "STAFF" },
    ],
  });

  // ---------------------------------------------------------------- workforce
  const employees = [
    {
      user: manager,
      jobTitle: "Operations Manager",
      role: "MANAGER",
      payRate: 48.5,
      payFrequency: "SALARY_ANNUAL",
      hireDate: daysAgo(1460),
      employmentType: "FULL_TIME",
    },
    {
      user: tech,
      jobTitle: "Field Service Technician",
      role: "STAFF",
      payRate: 34.0,
      hireDate: daysAgo(720),
      employmentType: "FULL_TIME",
    },
  ];

  const crew = [
    ["Daniel Okafor", "daniel", "Senior HVAC Technician", 41.25, 2100, "FULL_TIME"],
    ["Marisol Vega", "marisol", "Service Dispatcher", 27.5, 980, "FULL_TIME"],
    ["Tyler Brennan", "tyler", "Install Lead", 38.75, 1650, "FULL_TIME"],
    ["Aisha Rahman", "aisha", "Estimator", 36.0, 540, "FULL_TIME"],
    ["Kevin Doyle", "kevin", "Refrigeration Technician", 40.0, 1320, "FULL_TIME"],
    ["Sophia Rossi", "sophia", "Staff Accountant", 31.5, 760, "FULL_TIME"],
    ["Jamal Whitfield", "jamal", "Apprentice Technician", 22.0, 210, "FULL_TIME"],
    ["Nora Kim", "nora", "Project Coordinator", 29.0, 430, "PART_TIME"],
    ["Anthony Silva", "anthony", "Warehouse & Parts", 24.5, 610, "FULL_TIME"],
    ["Grace Mbeki", "grace", "Controls Engineer", 44.0, 300, "CONTRACTOR_1099"],
  ];

  const staffRows = [];
  for (const person of employees) {
    staffRows.push(
      await db.companyStaff.create({
        data: {
          userId: person.user.id,
          companyId: company.id,
          role: person.role,
          jobTitle: person.jobTitle,
          employmentType: person.employmentType,
          status: "ACTIVE",
          hireDate: person.hireDate,
          city: "Lowell",
          state: "MA",
          country: "United States",
          countryCode: "US",
          payRate: person.payRate,
          employmentClassification: "W2_EMPLOYEE",
          onboardingComplete: true,
          canReceivePayroll: true,
          isFeatured: person.jobTitle === "Operations Manager",
          bio:
            person.jobTitle === "Operations Manager"
              ? "Runs dispatch and delivery across the Lowell and Boston crews."
              : null,
          isActive: true,
        },
      })
    );
  }

  for (const [name, local, jobTitle, payRate, hired, employmentType] of crew) {
    const user = await mkUser(name, local, "STAFF", "COMPANY_STAFF");
    await db.companyMember.create({
      data: { userId: user.id, companyId: company.id, role: "STAFF" },
    });
    staffRows.push(
      await db.companyStaff.create({
        data: {
          userId: user.id,
          companyId: company.id,
          role: "STAFF",
          jobTitle,
          employmentType,
          status: jobTitle === "Apprentice Technician" ? "ON_LEAVE" : "ACTIVE",
          hireDate: daysAgo(hired),
          city: "Lowell",
          state: "MA",
          country: "United States",
          countryCode: "US",
          payRate,
          employmentClassification:
            employmentType === "CONTRACTOR_1099" ? "1099_CONTRACTOR" : "W2_EMPLOYEE",
          onboardingComplete: true,
          canReceivePayroll: employmentType !== "CONTRACTOR_1099",
          isActive: true,
        },
      })
    );
  }

  const [managerStaff, techStaff] = staffRows;
  const staffByName = (jobTitle) =>
    staffRows.find((s) => s.jobTitle === jobTitle) || managerStaff;

  // ----------------------------------------------------------------- catalog
  const products = [
    ["Carrier 5-Ton Rooftop Unit", "RTU-5T-CAR", 8450, 6120, 6, "Rooftop Units", "Packaged gas/electric rooftop unit, 5 tons, 208/230V three-phase."],
    ["Daikin VRV IV Outdoor Unit", "VRV-IV-DKN", 12900, 9750, 3, "VRF Systems", "Eight-port VRV outdoor unit for zoned commercial retrofits."],
    ["Honeywell T6 Pro Thermostat", "T6-PRO-HON", 189, 118, 42, "Controls", "Programmable commercial thermostat with occupancy sensing."],
    ["R-410A Refrigerant Cylinder (25 lb)", "REF-410A-25", 310, 214, 18, "Refrigerant", "Virgin R-410A in a returnable 25 lb cylinder."],
    ["March 3-Ton Air Handler", "AHU-3T-MAR", 2150, 1580, 7, "Air Handlers", "Horizontal air handler with ECM blower, 3 tons."],
    ["Kitchen Exhaust Fan 1200 CFM", "EXH-1200-CFM", 1340, 910, 5, "Ventilation", "Belt-drive upblast exhaust fan for commercial kitchens."],
    ["Little Giant Condensate Pump", "CP-LG-VCMA", 215, 128, 26, "Accessories", "Automatic condensate pump with safety switch."],
    ["MERV 13 Filter Case (12)", "FLT-M13-C12", 148, 92, 64, "Filters", "Pleated MERV 13 filters, 24x24x2, case of twelve."],
  ];
  const productRows = [];
  for (const [name, sku, price, unitCost, quantity, category, description] of products) {
    productRows.push(
      await db.product.create({
        data: {
          name,
          sku,
          price,
          unitCost,
          quantity,
          lowStockAlert: 5,
          category,
          description,
          companyId: company.id,
          isPublished: true,
          isFeatured: ["RTU-5T-CAR", "VRV-IV-DKN"].includes(sku),
          trackInventory: true,
        },
      })
    );
  }

  const services = [
    ["Emergency HVAC Service Call", "Emergency response, after-hours diagnosis and repair.", 225, "Service", "2 hours"],
    ["Quarterly Preventive Maintenance", "Filter changes, belt inspection, coil cleaning and refrigerant check.", 640, "Maintenance", "Per visit"],
    ["Rooftop Unit Installation", "Crane set, curb adapter, gas and electrical connection, commissioning.", 3800, "Installation", "3–5 days"],
    ["Ductwork Design & Fabrication", "Load calculation, layout, fabrication and balancing.", 4500, "Installation", "1–2 weeks"],
    ["Refrigeration Rack Repair", "Rack diagnostics, compressor replacement and leak repair.", 1250, "Refrigeration", "1–3 days"],
    ["Building Automation Retrofit", "Controls retrofit with trending, alarms and remote access.", 9800, "Controls", "3–4 weeks"],
  ];
  const serviceRows = [];
  for (const [name, description, price, category, duration] of services) {
    serviceRows.push(
      await db.service.create({
        data: { name, description, price, category, duration, companyId: company.id },
      })
    );
  }

  // --------------------------------------------------------------- customers
  const customers = [
    ["Beacon Hill Property Group", "dana.reyes@beaconhillpg.example.com", "Dana Reyes", "Facilities Director"],
    ["Lowell General Hospital", "facilities@lowellgeneral.example.com", "Alan Cho", "Plant Operations"],
    ["Market Basket Chelmsford", "store.chelmsford@marketbasket.example.com", "Rita Alvarez", "Store Manager"],
    ["Mill No. 5 Lofts", "mgmt@millno5.example.com", "Peter Ducharme", "Property Manager"],
    ["Cross Point Tower", "ops@crosspointtower.example.com", "Yvette Lambert", "Building Engineer"],
    ["UMass Lowell Facilities", "workorders@uml.example.com", "Sam Patel", "Work Order Desk"],
  ];
  const customerRows = [];
  for (const [name, email, contact, title] of customers) {
    const user = await db.user.create({
      data: {
        name: `${contact} (${name})`,
        email: `${email.split("@")[0]}.demo@${DEMO_DOMAIN}`,
        role: "COMPANY_CUSTOMER",
        plan: "COMPANY_CUSTOMER",
        emailVerified: new Date(),
        isActive: true,
      },
    });
    await db.companyMember.create({
      data: { userId: user.id, companyId: company.id, role: "COMPANY_CUSTOMER" },
    });
    customerRows.push({ user, name, email, contact, title });
  }

  // ---------------------------------------------------------------- invoices
  const invoiceSpecs = [
    ["INV-2026-1041", 0, "PAID", 8450, 0, 62, "Rooftop unit replacement — Lowell General, roof B", 2],
    ["INV-2026-1042", 1, "PAID", 1280, 0, 55, "Quarterly PM visits, Q1 — two buildings", 1],
    ["INV-2026-1043", 2, "SENT", 3800, 0, 12, "RTU install, Market Basket Chelmsford", 1],
    ["INV-2026-1044", 3, "OVERDUE", 4500, 0, 41, "Ductwork fabrication — Mill No. 5 penthouse", 1],
    ["INV-2026-1045", 4, "PARTIALLY_PAID", 12500, 0, 28, "Cooling tower rebuild, phase 1", 3],
    ["INV-2026-1046", 5, "SENT", 9800, 0, 9, "BAS retrofit — UML lab wing", 2],
    ["INV-2026-1047", 0, "OVERDUE", 640, 0, 38, "Preventive maintenance — Beacon Hill, March", 1],
    ["INV-2026-1048", 1, "PAID", 310, 0, 74, "Refrigerant recharge, AHU-4", 1],
    ["INV-2026-1049", 2, "PAID", 2150, 0, 88, "Air handler replacement, receiving dock", 1],
    ["INV-2026-1050", 3, "DRAFT", 1340, 0, 2, "Kitchen exhaust fan — quote pending approval", 1],
    ["INV-2026-1051", 4, "SENT", 225, 0, 6, "After-hours emergency call, 11:40pm", 1],
    ["INV-2026-1052", 5, "PAID", 12900, 0, 96, "VRV outdoor unit — lab retrofit deposit", 1],
  ];

  for (const [number, customerIdx, status, amount, tax, issuedDaysAgo, description, qty] of invoiceSpecs) {
    const customer = customerRows[customerIdx];
    const total = amount + tax;
    const issueDate = daysAgo(issuedDaysAgo);
    const invoice = await db.invoice.create({
      data: {
        invoiceNumber: number,
        companyId: company.id,
        userId: customer.user.id,
        type: "CUSTOM",
        status,
        customerEmail: customer.email,
        customerName: customer.name,
        customerPhone: "+1 978 555 01" + (10 + customerIdx),
        amount,
        tax,
        total,
        items: [
          { description, quantity: qty, unitPrice: Number((amount / qty).toFixed(2)), amount },
        ],
        issueDate,
        dueDate: new Date(issueDate.getTime() + 30 * 24 * 60 * 60 * 1000),
        paidAt: status === "PAID" ? new Date(issueDate.getTime() + 9 * 24 * 60 * 60 * 1000) : null,
        paymentMethod: status === "PAID" ? "ach" : null,
        notes: "Thank you for your business. Remit by ACH or check.",
        terms: "Net 30. 1.5% monthly on past-due balances.",
        createdBy: admin.id,
        sentAt: status === "DRAFT" ? null : issueDate,
      },
    });

    if (status === "PAID" || status === "PARTIALLY_PAID") {
      const paidAmount = status === "PAID" ? total : Number((total * 0.4).toFixed(2));
      await db.payment.create({
        data: {
          companyId: company.id,
          invoiceId: invoice.id,
          amount: paidAmount,
          status: "SUCCEEDED",
          paymentMethod: status === "PAID" ? "ach" : "check",
          customerEmail: customer.email,
          customerName: customer.name,
          description: `Payment for ${number}`,
          processedAt: new Date(issueDate.getTime() + 9 * 24 * 60 * 60 * 1000),
        },
      });
    }
  }

  // ------------------------------------------------------------------ orders
  const orderStatuses = ["DELIVERED", "SHIPPED", "PROCESSING", "CONFIRMED", "PENDING"];
  for (let i = 0; i < 10; i += 1) {
    const customer = customerRows[i % customerRows.length];
    const status = orderStatuses[i % orderStatuses.length];
    const product = productRows[i % productRows.length];
    const quantity = 1 + (i % 3);
    const subtotal = Number((Number(product.price) * quantity).toFixed(2));
    const shipping = subtotal > 1000 ? 0 : 45;
    const total = Number((subtotal + shipping).toFixed(2));

    const order = await db.storefrontOrder.create({
      data: {
        orderNumber: `ORD-2026-20${10 + i}`,
        companyId: company.id,
        userId: customer.user.id,
        customerEmail: customer.email,
        customerName: customer.name,
        customerPhone: "+1 978 555 01" + (20 + i),
        shippingAddress: {
          line1: "78 Phoenix Avenue",
          city: "Lowell",
          state: "MA",
          postalCode: "01852",
          country: "United States",
        },
        status,
        paymentStatus: status === "PENDING" ? "PENDING" : "PAID",
        subtotal,
        tax: 0,
        shipping,
        discount: 0,
        total,
        paymentMethod: status === "PENDING" ? null : "credit_card",
        customerNotes: i % 3 === 0 ? "Please call the site super before delivery." : null,
        internalNotes: i % 4 === 0 ? "Crane required — schedule with Tyler." : null,
        shippedAt: ["SHIPPED", "DELIVERED"].includes(status)
          ? daysAgo(12 - i)
          : null,
        deliveredAt: status === "DELIVERED" ? daysAgo(10 - i) : null,
      },
    });

    await db.storefrontOrderItem.create({
      data: {
        orderId: order.id,
        productId: product.id,
        itemName: product.name,
        itemSku: product.sku,
        quantity,
        price: product.price,
        total: subtotal,
      },
    });
  }

  // ------------------------------------------------------- teams and projects
  const serviceTeam = await db.team.create({
    data: {
      name: "Service Division",
      description: "Preventive maintenance, emergency calls and small repairs.",
      companyId: company.id,
    },
  });
  const installTeam = await db.team.create({
    data: {
      name: "Install Crew A",
      description: "Rooftop, VRF and controls installs.",
      companyId: company.id,
    },
  });

  for (const staff of staffRows.slice(0, 5)) {
    await db.teamMember.create({
      data: {
        teamId: serviceTeam.id,
        staffId: staff.id,
        role: staff.jobTitle === "Operations Manager" ? "MANAGER" : "STAFF",
      },
    });
  }
  for (const staff of staffRows.slice(5, 9)) {
    await db.teamMember.create({
      data: { teamId: installTeam.id, staffId: staff.id, role: "STAFF" },
    });
  }

  const projectSpecs = [
    ["Lowell General — RTU Replacement", "IN_PROGRESS", 84500, 38, 4, serviceTeam.id, "Replacement of four rooftop units on roof B, phased to keep the OR wing online."],
    ["Mill No. 5 Lofts — VRF Retrofit", "PLANNING", 132000, 20, -25, installTeam.id, "Convert 42 apartment units from PTAC to a Daikin VRV system."],
    ["Cross Point Tower — Cooling Tower Rebuild", "IN_PROGRESS", 210000, 70, 15, installTeam.id, "Rebuild two cells, replace fill and spray headers, add VFDs."],
    ["Market Basket Chelmsford — Rack Replacement", "BLOCKED", 96000, 45, 30, serviceTeam.id, "Awaiting store approval on a night-shift schedule."],
    ["UMass Lowell — Lab Exhaust Upgrade", "COMPLETED", 158000, 120, -12, installTeam.id, "New upblast fans, VFD control and BAS tie-in for six labs."],
    ["Burlington Mall — BAS Retrofit", "ON_HOLD", 74000, 10, 60, serviceTeam.id, "Owner is re-sequencing capital projects; pricing valid to Q3."],
  ];

  const taskTitles = [
    ["Site survey and load calculation", "COMPLETED", "HIGH"],
    ["Submit permit package to Lowell ISD", "IN_PROGRESS", "HIGH"],
    ["Order rooftop units (4x 5-ton)", "IN_PROGRESS", "MEDIUM"],
    ["Crane rental and street closure permit", "TODO", "MEDIUM"],
    ["Commission and balance airflows", "TODO", "MEDIUM"],
  ];

  for (const [name, status, estimatedCost, startedDaysAgo, endInDays, teamId, description] of projectSpecs) {
    const project = await db.project.create({
      data: {
        name,
        description,
        teamId,
        companyId: company.id,
        projectManagerId: managerStaff.id,
        teamLeadId: techStaff.id,
        status,
        projectType: "COMPANY_CUSTOMER",
        category: "INTERNAL",
        currency: "USD",
        estimatedCost,
        estimatedMarkup: Number((estimatedCost * 0.22).toFixed(2)),
        startDate: daysAgo(startedDaysAgo),
        endDate: daysAhead(endInDays),
        sortOrder: 0,
      },
    });

    for (let t = 0; t < taskTitles.length; t += 1) {
      const [title, taskStatus, priority] = taskTitles[t];
      await db.task.create({
        data: {
          title,
          description: null,
          projectId: project.id,
          createdById: managerStaff.id,
          assignedToId: staffRows[(t + 1) % staffRows.length].id,
          status: taskStatus,
          priority,
          dueDate: daysAhead(3 + t * 4),
          completedAt: taskStatus === "COMPLETED" ? daysAgo(4) : null,
          timeEntry: taskStatus === "COMPLETED" ? 240 : 0,
          order: t,
        },
      });
    }
  }

  // --------------------------------------------------------------- timesheets
  for (let day = 0; day < 10; day += 1) {
    for (const staff of [techStaff, staffByName("Senior HVAC Technician"), staffByName("Install Lead")]) {
      const clockIn = daysAgo(day);
      clockIn.setHours(7, 5 + (day % 4) * 3, 0, 0);
      const clockOut = new Date(clockIn.getTime() + (8 * 60 + 15 + (day % 3) * 30) * 60 * 1000);
      const totalMinutes = Math.round((clockOut - clockIn) / 60000) - 30;
      await db.timeEntry.create({
        data: {
          staffId: staff.id,
          companyId: company.id,
          clockIn,
          clockOut,
          breakMinutes: 30,
          totalMinutes,
          totalHours: Number((totalMinutes / 60).toFixed(2)),
          status: "CLOCKED_OUT",
          notes: day % 3 === 0 ? "On site at Lowell General, roof B." : null,
          isApproved: day > 2,
          approvedBy: day > 2 ? admin.id : null,
          approvedAt: day > 2 ? daysAgo(day - 1) : null,
        },
      });
    }
  }

  // ------------------------------------------------------------ testimonials
  const testimonials = [
    ["Alan Cho", "facilities@lowellgeneral.example.com", "Plant Operations, Lowell General Hospital", 5, "Ironbridge had our second rooftop back online before the OR schedule was affected. The paperwork, the deposit and the change orders were all in the portal the same day.", true],
    ["Dana Reyes", "dana.reyes@beaconhillpg.example.com", "Facilities Director, Beacon Hill Property Group", 5, "We moved six buildings onto their maintenance contract. I can pull every invoice and service visit without emailing anyone.", true],
    ["Rita Alvarez", "store.chelmsford@marketbasket.example.com", "Store Manager, Market Basket Chelmsford", 4, "The night crew was respectful and the case temperatures held through the swap. Scheduling took two tries.", false],
    ["Peter Ducharme", "mgmt@millno5.example.com", "Property Manager, Mill No. 5 Lofts", 5, "Clear quotes, no surprise line items, and the VRF design actually accounted for the building's odd riser layout.", true],
  ];
  for (let i = 0; i < testimonials.length; i += 1) {
    const [customerName, customerEmail, customerTitle, rating, testimonial, isFeatured] = testimonials[i];
    await db.testimonial.create({
      data: {
        companyId: company.id,
        customerName,
        customerEmail,
        customerTitle,
        rating,
        testimonial,
        status: "APPROVED",
        approvedBy: admin.id,
        approvedAt: daysAgo(20 - i * 3),
        isFeatured,
        displayOrder: i,
      },
    });
  }

  // ------------------------------------------------------------------- leads
  const leads = [
    ["Teresa Nguyen", "teresa@northcanalbrew.example.com", "+1 978 555 0177", "website", "Opening a second taproom, needs a 7.5-ton rooftop and exhaust.", "NEW"],
    ["Bill Hargrove", "bill@hargroveproperties.example.com", "+1 781 555 0121", "referral", "Six-building portfolio, wants a maintenance quote before winter.", "CONTACTED"],
    ["Ines Duarte", "ines@duartemarkets.example.com", "+1 617 555 0143", "phone", "Walk-in cooler is short-cycling. Wants someone out this week.", "QUALIFIED"],
    ["Owen Fitzgerald", "owen@fitzdevelopment.example.com", "+1 508 555 0166", "website", "New 40-unit build, VRF design and install, bid due next month.", "NEW"],
    ["Priya Shah", "priya@shahdental.example.com", "+1 978 555 0189", "google", "Dental office, two exam rooms, airflow and filtration questions.", "CONTACTED"],
    ["Rick Alvarez", "rick@alvarezcoldstorage.example.com", "+1 413 555 0110", "referral", "Rack replacement at a cold storage warehouse, 60k sq ft.", "NEW"],
  ];
  for (let i = 0; i < leads.length; i += 1) {
    const [name, email, phone, source, message, status] = leads[i];
    await db.lead.create({
      data: { companyId: company.id, name, email, phone, source, message, status },
    });
  }

  const counts = {
    employees: staffRows.length,
    products: productRows.length,
    services: serviceRows.length,
    invoices: invoiceSpecs.length,
    orders: 10,
    projects: projectSpecs.length,
    customers: customerRows.length,
    leads: leads.length,
  };

  console.log("Demo tenant ready:", JSON.stringify(counts));
  console.log(`  admin:   ${admin.email}`);
  console.log(`  manager: ${manager.email}`);
  console.log(`  staff:   ${tech.email}`);
  console.log(`  password for all three: ${DEMO_PASSWORD}`);
}

main()
  .catch((error) => {
    console.error("Demo seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
