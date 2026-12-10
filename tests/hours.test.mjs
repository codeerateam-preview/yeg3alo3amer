/* Unit tests for the opening-hours logic. Run with: node tests/hours.test.mjs */

import { cairoClock, isOpenAt, isOpenNow, scheduleFor, toMinutes } from "../assets/js/hours.js";

let passed = 0;
const failures = [];

function check(label, actual, expected) {
  if (actual === expected) {
    passed += 1;
    return;
  }
  failures.push(`${label}: expected ${expected}, got ${actual}`);
}

const SAT = 6, SUN = 0, THU = 4, FRI = 5;

/* --- parsing and the stored windows --- */
check("toMinutes 12:00", toMinutes("12:00"), 720);
check("toMinutes 01:00", toMinutes("01:00"), 60);
check("Sat-Thu window closes next day", JSON.stringify(scheduleFor(THU)), JSON.stringify({ open: 720, close: 1500 }));
check("Friday window closes next day", JSON.stringify(scheduleFor(FRI)), JSON.stringify({ open: 840, close: 1560 }));

/* --- Saturday to Thursday: 12:00 -> 01:00 next day --- */
check("Thu 11:59 closed", isOpenAt(THU, 719), false);
check("Thu 12:00 open (opening minute)", isOpenAt(THU, 720), true);
check("Thu 12:01 open", isOpenAt(THU, 721), true);
check("Thu 23:59 open (minute before midnight)", isOpenAt(THU, 1439), true);
check("Fri 00:00 open (midnight, Thursday window)", isOpenAt(FRI, 0), true);
check("Fri 00:59 open", isOpenAt(FRI, 59), true);
check("Fri 01:00 closed (closing minute)", isOpenAt(FRI, 60), false);
check("Fri 01:01 closed", isOpenAt(FRI, 61), false);
check("Sat 00:30 open", isOpenAt(SAT, 30), true);
check("Sat 00:59 open", isOpenAt(SAT, 59), true);
check("Sat 01:00 open (still inside Friday window)", isOpenAt(SAT, 60), true);
check("Sun 00:30 open (Saturday row spills over)", isOpenAt(SUN, 30), true);
check("Sun 01:00 closed", isOpenAt(SUN, 60), false);

/* --- Friday: 14:00 -> 02:00 next day --- */
check("Fri 13:59 closed", isOpenAt(FRI, 839), false);
check("Fri 14:00 open (opening minute)", isOpenAt(FRI, 840), true);
check("Fri 23:59 open (minute before midnight)", isOpenAt(FRI, 1439), true);
check("Sat 00:00 open (midnight, Friday window)", isOpenAt(SAT, 0), true);
check("Sat 01:59 open (minute before closing)", isOpenAt(SAT, 119), true);
check("Sat 02:00 closed (closing minute)", isOpenAt(SAT, 120), false);
check("Sat 02:01 closed", isOpenAt(SAT, 121), false);
check("Sat 11:59 closed (before Saturday opening)", isOpenAt(SAT, 719), false);
check("Sat 12:00 open", isOpenAt(SAT, 720), true);

/* --- the Cairo clock: fixed UTC instants (Egypt is UTC+2 in winter, UTC+3 in summer DST) --- */
const clock = cairoClock(new Date("2026-12-10T22:30:00Z"));
check("22:30Z in December is Friday 00:30 in Cairo", JSON.stringify(clock), JSON.stringify({ dayIndex: FRI, minutes: 30 }));

check("23:59 Cairo Thursday is open", isOpenNow(new Date("2026-12-10T21:59:00Z")), true);
check("00:30 Cairo Friday is open (Thursday spill)", isOpenNow(new Date("2026-12-10T22:30:00Z")), true);
check("01:05 Cairo Friday is closed", isOpenNow(new Date("2026-12-10T23:05:00Z")), false);
check("12:00 Cairo Thursday is open (opening minute)", isOpenNow(new Date("2026-12-10T10:00:00Z")), true);
check("14:00 Cairo Friday is open (opening minute)", isOpenNow(new Date("2026-12-11T12:00:00Z")), true);
check("01:30 Cairo Saturday is open (Friday spill)", isOpenNow(new Date("2026-12-11T23:30:00Z")), true);
check("02:05 Cairo Saturday is closed", isOpenNow(new Date("2026-12-12T00:05:00Z")), false);
check("01:30 Cairo Saturday in July is open (DST, UTC+3)", isOpenNow(new Date("2026-07-10T22:30:00Z")), true);
check("02:05 Cairo Saturday in July is closed", isOpenNow(new Date("2026-07-10T23:05:00Z")), false);
check("Sunday 00:45 Cairo is open", isOpenNow(new Date("2026-12-12T22:45:00Z")), true);
check("Sunday 01:15 Cairo is closed", isOpenNow(new Date("2026-12-12T23:15:00Z")), false);

console.log(`${passed} checks passed, ${failures.length} failed`);
if (failures.length) {
  failures.forEach((line) => console.log("FAIL " + line));
  process.exit(1);
}
