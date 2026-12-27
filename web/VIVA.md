# Viva notes: web dashboard

## Ek line mein

Yeh React ka dashboard hai jahan admin exams aur students banata hai, aur teacher AI ke alerts dekh kar faisla karta hai.

## Data ka rasta

```
Screen (pages)  ->  api  ->  mockApi (abhi: sample data)
                         ->  realApi (baad mein: Express + MongoDB)
```

Koi screen khud `fetch` nahi karti. Sab `src/api/index.js` se guzarta hai. Is liye backend tayyar hone par sirf `.env` ki ek line badalti hai.

## Kaunsi file kya karti hai

| File | Kaam |
|---|---|
| `src/App.jsx` | kaunse address par kaunsi screen khulti hai (routing) |
| `src/lib/auth.jsx` | kaun login hai, admin ya invigilator |
| `src/lib/notifications.jsx` | har 5 second baad naye alerts poochta hai aur popup dikhata hai |
| `src/lib/useLoad.js` | data mangwana aur error pakarna, har screen isay use karti hai |
| `src/lib/stats.js` | charts ki ginti |
| `src/pages/Alerts.jsx` | alert review: filters, tasveer, "ignore" ya "follow-up" |
| `src/components/AlertReview.jsx` | ek alert ka card: tasveer, note aur do buttons. Overview aur Alerts dono isay use karte hain |
| `src/components/BarChart.jsx`, `Donut.jsx` | charts, bina kisi chart library ke |
| `src/styles.css` | rang, fonts aur layout. Sab rang file ke shuru mein ek jagah likhe hain |

## React ke lafz

- **Component:** screen ka ek hissa, jo ek function hota hai. Misal: `Students`.
- **Props:** woh cheezein jo ek component doosre ko deta hai. Misal: `<AlertStatus status="new" />`.
- **useState:** woh cheez yaad rakhta hai jo badalti hai. Badalne par screen khud naye siray se banti hai.
- **useEffect:** screen banne ke baad kaam chalata hai, jaise data mangwana ya timer lagana.
- **Context:** aisi cheez jo har screen ko chahiye, jaise login user, har jagah props bheje baghair.

## Mumkin sawal

**Login kaise kaam karta hai?**
Email aur password backend ko jate hain. Sahi hon to woh ek token deta hai. Token `sessionStorage` mein rehta hai aur har request ke saath jata hai. Tab band karne par khatam ho jata hai.

**Kya invigilator admin ka page khol sakta hai?**
Nahi, us ke liye woh route banta hi nahi. Lekin asal hifazat backend ki hai, woh har request par role check karega.

**Alert mein student ka naam kaise aata hai?**
AI sirf seat batata hai, misal `seat_2`. Exam ki list mein likha hai ke us seat par kaun hai. Is liye naam ka matlab hai "is seat ka student", na ke AI ne chehra pehchana.

**Kya system batata hai ke student ne cheating ki?**
Nahi. Woh sirf ek lamha dikhata hai. Faisla teacher karta hai. Is liye buttons "Reviewed, ignore" aur "Needs follow-up" hain.

**Confidence kya hai?**
Model kitna yaqeen rakhta hai ke yeh phone hai. "Seat left" par percent nahi dikhate, kyun ke woh waqt ka rule hai, model ka andaza nahi.

**Tasveeren kahan save hoti hain?**
Student ki photos save nahi hongi. AI un se 128 numbers banata hai (embedding), aur backend sirf woh numbers rakhega.

**Har 5 second baad kyun poochte hain, WebSocket kyun nahi?**
Yeh asaan hai aur ek chhote demo ke liye kaafi hai. Isay polling kehte hain. WebSocket baad mein lagaya ja sakta hai.

**Kya yeh asli data hai?**
Abhi nahi. Yeh sample data hai, naam bhi banaye hue hain. Yeh baat khud sach sach bata dein.
