import {test} from "node:test";
import {deepEqual,equal} from "node:assert/strict";
import {templateMessage,validSignature} from "../supabase/functions/notify-host/whatsapp";
import {createHmac} from "node:crypto";

const example={
  listings:{name:"Loft in Kilimani",host:"Amina"},
  arrival:"2027-01-01",departure:"2027-01-04",guests:2,phone:"254700000001",guest_name:"Test Guest",email:null,
};
test("owner is the recipient and guest is the reply contact",()=>{
 const owner="254700000002";
 const payload=templateMessage(example,owner,false,"en_US");
 equal(payload.to,owner);
 equal(payload.template.name,"stay_booking_enquiry");
 deepEqual(payload.template.components[0].parameters.map(p=>p.text),["Amina","Loft in Kilimani","2027-01-01","2027-01-04","2","Test Guest","+254700000001","Not provided"]);
 const reminder=templateMessage(example,owner,true,"en_US");
 equal(reminder.template.name,"stay_calendar_reminder");
 equal(reminder.template.components[0].parameters.length,3);
});
test("webhook verification rejects tampered payloads",async()=>{
 const body=new TextEncoder().encode("test");
 const signature="sha256="+createHmac("sha256","fixture").update(body).digest("hex");
 equal(await validSignature(body.buffer,signature,"fixture"),true);
 body[1]=0;
 equal(await validSignature(body.buffer,signature,"fixture"),false);
 equal(await validSignature(body.buffer,"","fixture"),false);
});
