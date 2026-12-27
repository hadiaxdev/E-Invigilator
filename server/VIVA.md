# Viva notes: backend

## Ek line mein

Yeh Node.js aur Express ka server hai jo dashboard, mobile app aur AI ke darmiyan baitha hai, aur sara data MongoDB mein rakhta hai.

## Data ka rasta

```
Dashboard / mobile app  ->  Express  ->  MongoDB
                               |
                               ->  AI service (Python)  ->  camera
```

Dashboard aur app kabhi seedha database ya AI se baat nahi karte. Is liye login aur ijazat ek hi jagah check hoti hai.

## Ek request ka safar

1. Dashboard `GET /api/exams` bhejta hai, saath mein login token.
2. `requireUser` token check karta hai aur dekhta hai ke account abhi on hai.
3. `routes/exams.js` MongoDB se exams leta hai. Invigilator ko sirf apne exams milte hain.
4. `examView` faltu cheezein hata kar jawab JSON mein bhejta hai.

## Paanch collections

| Collection | Is mein kya hai |
|---|---|
| `users` | admin aur invigilators |
| `students` | roll number, naam, aur chehre ke 128 numbers |
| `exams` | course, waqt, hall, invigilator, aur students ki list seat ke saath |
| `entries` | darwaze par kaun aaya aur andar jane diya ya nahi |
| `alerts` | AI ke alerts, chhoti tasveer, aur teacher ka faisla |

## Kaunsi file kya karti hai

| File | Kaam |
|---|---|
| `src/index.js` | database se connect karta hai aur server chalata hai |
| `src/app.js` | kaunsa address kis file mein jata hai |
| `src/models/index.js` | collections ki shakal (schema) |
| `src/lib/auth.js` | password, token aur role |
| `src/lib/check.js` | bahar se aane wale data ki jaanch |
| `src/lib/ai.js` | Python AI service se baat |
| `src/routes/examDay.js` | exam shuru, khatam, face check aur camera |
| `src/routes/receiveAlert.js` | AI ka alert yahan aata hai |

## Mumkin sawal

**Password kaise save hota hai?**
Sirf bcrypt hash save hota hai, asli password kahin nahi. Hash se password wapas nahi nikal sakta. Login par bcrypt dobara check karta hai.

**JWT token kya hai?**
Login ke baad server ek signed token deta hai jo 12 ghante chalta hai. Us mein sirf user ki id hoti hai. Koi usay badle to signature ghalat ho jata hai aur server 401 deta hai.

**401 aur 403 mein farq?**
401 matlab "pehle login karo". 403 matlab "login to ho, lekin ijazat nahi", jaise invigilator admin ka kaam kare.

**Invigilator doosre ka exam dekh sakta hai?**
Nahi. Database ki search mein hi likha hai ke sirf us ke apne exams aayen. Doosre ka exam maange to 404 milta hai.

**Middleware kya hota hai?**
Woh function jo asal kaam se pehle chalta hai. Misal: `requireUser` aur `adminOnly`.

**Mongoose kyun?**
MongoDB khud koi shakal zaroori nahi karta. Mongoose schema deta hai, jaise roll number unique hona chahiye.

**AI ko login kyun nahi chahiye?**
Woh insaan nahi, program hai. Us ke paas ek secret key hai (`AI_API_KEY`) jo dono taraf `X-API-Key` header mein jati hai.

**Ek alert do dafa aa jaye to?**
Har alert ki apni `alertId` hai aur woh unique hai. Doosri dafa server 200 deta hai lekin dobara save nahi karta.

**AI ko student ka naam kaise pata chalta hai?**
Hall mein AI sirf seat batata hai, misal `seat_2`. Server exam ki list se dekhta hai ke us seat par kaun hai.

**Photos kahan jati hain?**
Kahin save nahi hotin. AI un se 128 numbers banata hai aur sirf woh save hote hain, woh bhi student ki ijazat ke baad. Alert ki chhoti tasveer 30 din baad khud delete ho jati hai.

**AI band ho jaye to?**
Face check par saaf error aata hai, aur invigilator card dekh kar khud entry kar sakta hai. Exam phir bhi khatam ho sakta hai, bas ek warning aati hai.

**Kya server batata hai ke student ne cheating ki?**
Nahi. Woh sirf alert save karta hai. Faisla teacher ka hota hai.

**Tests kya check karte hain?**
12 tests: ghalat login, roles, exam ke rules, face check, alerts aur snapshot ka delete hona. Tests mein AI nakli hai, database asli MongoDB hai.
