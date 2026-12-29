"use client";

import { Button } from "@/components/ui/button";
import { chooseMeasure } from "../hooks/useMeasure";

/** Refuser est aussi visible et aussi simple qu'accepter (CNIL). */
export function MeasureButtons() {
  return (
    <div className="grid grid-cols-2 gap-3">
      <Button variant="secondary" onClick={() => chooseMeasure("denied")}>
        Refuser
      </Button>
      <Button variant="secondary" onClick={() => chooseMeasure("granted")}>
        Accepter
      </Button>
    </div>
  );
}
