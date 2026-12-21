const { auth } = require("./firebaseAdmin");

const ADMIN_UID = "HSFPpnj8GyZT5wnmNexTvYD9ekO2";

async function setAdmin() {
  try {
    await auth.setCustomUserClaims(ADMIN_UID, {
      admin: true,
    });

    console.log("NOVELLE Admin role assigned successfully!");

    process.exit(0);
  } catch (error) {
    console.error("Failed to assign admin role:", error);
    process.exit(1);
  }
}

setAdmin();