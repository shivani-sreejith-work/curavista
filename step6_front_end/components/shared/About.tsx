"use client";
import { codeLink, siteName } from "@/lib/site";
import { Drawer } from "./Drawer";

export function About({ close }: { close: () => void }) {
  return (
    <Drawer title={`About ${siteName}`} close={close}>
      <p>{siteName} looks at your past patient numbers, finds the coming weeks with too few staff, and helps you fill them in time.</p>
      <p><b>This is a prototype.</b> It shows how such a system can work. It isn’t used in a real hospital.</p>
      <h3>What is real?</h3>
      <p>The state numbers in the analyst screens are real and come from the CDC. The sample hospital, every patient, every note and the reminder test are made up.</p>
      <h3>Who sees what?</h3>
      <p>A key opens one hospital and one job. The database itself keeps hospitals apart, and only the admin sees names. The demo saves nothing outside this browser.</p>
      <h3>What do you need from patients?</h3>
      <p>For the staff plan, only a weekly total, such as “198 patients”. No patient records. The follow-up calls are a separate part: the score says who may stop coming to their care and could use a call. It is not for emergencies, and it never says who to treat first. It works with codes, not names.</p>
      <h3>Who decides?</h3>
      <p>You do. This is advice for planning, not a medical device. Please don’t enter names or details of real patients.</p>
      <p><a href={codeLink}>See the code, and run the full app yourself</a></p>
    </Drawer>
  );
}
