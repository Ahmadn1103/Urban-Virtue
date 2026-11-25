"use client";

import { useEffect } from "react";

// Empties the bag once an order has gone through, and sets the header count back to zero
export default function ClearBag() {
  useEffect(() => {
    fetch("/api/bag", { method: "DELETE" })
      .then(() => window.dispatchEvent(new CustomEvent("uv:bag-count", { detail: 0 })))
      .catch(() => {});
  }, []);
  return null;
}
