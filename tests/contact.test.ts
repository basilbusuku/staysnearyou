import { test } from "node:test";
import { equal } from "node:assert/strict";
import { contactNumber } from "../src/lib/contact";

test("normalizes Kenyan mobile numbers for WhatsApp", () => {
  for (const raw of ["0712 345 678", "+254 712-345-678", "254712345678", "712345678"])
    equal(contactNumber(raw), "254712345678");
  equal(contactNumber("0112 345 678"), "254112345678");
});
test("allows explicit international numbers and rejects malformed inputs", () => {
  equal(contactNumber("+44 7700 900123"), "447700900123");
  for (const raw of ["", "abc", "+2540712345678", "0700", "254200123456", "07123456789"])
    equal(contactNumber(raw), null);
});
