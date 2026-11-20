"use client";
import { useEffect, useState } from "react";
import { safeReturnTo } from "./return-to";
export function useReturnTo() {
  const [returnTo, setReturnTo] = useState("/");
  useEffect(() => {
    setReturnTo(safeReturnTo());
  }, []);
  return returnTo;
}
