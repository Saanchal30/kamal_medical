import { ensureSeeded } from "./seed";

ensureSeeded()
  .then(() => {
    console.log("Database seeded successfully.");
    process.exit(0);
  })
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  });
