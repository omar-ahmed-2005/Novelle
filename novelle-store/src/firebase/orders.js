import {
  collection,
  addDoc,
  serverTimestamp,
} from "firebase/firestore";

import db from "./firestore";

// CREATE NEW ORDER
export const createOrder = async (orderData) => {
  try {
    const ordersCollection = collection(db, "orders");

    const docRef = await addDoc(ordersCollection, {
      ...orderData,
      status: "pending",
      createdAt: serverTimestamp(),
    });

    return {
      success: true,
      orderId: docRef.id,
    };

  } catch (error) {
    console.error("Error creating order:", error);

    return {
      success: false,
      error: error.message,
    };
  }
};