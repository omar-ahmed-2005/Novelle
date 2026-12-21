const { db } = require("./firebaseAdmin");
const products = require("./products");

async function seedProducts() {
  try {
    console.log("Starting products migration...");

    let added = 0;
    let skipped = 0;

    for (const product of products) {
      const productRef = db
        .collection("products")
        .doc(product.productCode);

      const existingProduct = await productRef.get();

      if (existingProduct.exists) {
        console.log(`Skipped: ${product.productCode}`);
        skipped++;
        continue;
      }

      await productRef.set({
        ...product,
        category: "",
        description: "",
        descriptionAr: "",
        stock: 0,
        discount: 0,
        image: "",
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      console.log(`Added: ${product.productCode}`);
      added++;
    }

    console.log("--------------------------------");
    console.log("Products migration completed!");
    console.log(`Added: ${added}`);
    console.log(`Skipped: ${skipped}`);
    console.log("--------------------------------");

    process.exit(0);
  } catch (error) {
    console.error("Migration failed:", error);
    process.exit(1);
  }
}

seedProducts();