# Viva notes: AI part

## Ek line mein

Python ki service camera dekhti hai, phone aur khali seat ka alert backend ko bhejti hai, aur darwaze par student ka chehra check karti hai. Faisla hamesha teacher karta hai.

## Data ka rasta

```
Camera -> YOLO (log aur phone dhoondna) -> rules (alert banta hai ya nahi) -> Express backend -> web aur mobile
Darwaze ki photo -> face check -> AUTHORIZED / NOT_ON_LIST / NO_FACE
```

## Kaunsi file kya karti hai

| File | Kaam |
|---|---|
| `src/service.py` | web service: camera chalana, alerts bhejna, face check |
| `src/rules.py` | alert kab banta hai, saari limits yahan hain |
| `src/monitor.py` | wohi rules, laptop ki window mein |
| `src/setup_zones.py` | har seat ka dabba banana |
| `src/enroll.py`, `src/entry_checkup.py` | CV project wala face check |
| `src/live_check.py` | videos par test, live speed ke saath |
| `API.md` | backend AI se kaise baat karega |
| `RESULTS.md` | test ke numbers aur kamzoriyan |

## Lafz

- **YOLOv8n:** pehle se train kiya hua model jo tasveer mein cheezein dhoondta hai. Hum sirf "person" aur "cell phone" use karte hain.
- **Confidence:** model kitna yaqeen rakhta hai, 0 se 1.
- **Seat zone:** tasveer mein seat ka dabba, `zones.json` mein.
- **Embedding:** chehre ke 128 numbers. Ek hi bande ke numbers qareeb hote hain.
- **Threshold:** woh limit jis se faisla hota hai. Chehre ke liye fasla 0.45 ya kam ho to match.

## Mumkin sawal

**Seat khali hone ka pata kaise chalta hai?**
Dekhte hain ke kisi bande ka darmiyan seat ke dabbe mein hai ya nahi. 20 second tak koi na ho to alert aata hai. 30 second se choti video mein 3 second rakha hai.

**Phone ka alert ek hi frame par kyun nahi aata?**
Ek frame mein ghalti ho sakti hai. Is liye 10 frames mein 3 baar phone nazar aana chahiye, slow laptop par 2 baar.

**Phone ka alert der se kyun aata hai?**
Hath mein chhupa phone model ko kam nazar aata hai, aur laptop 1 second mein sirf 3 ke qareeb frames dekhta hai. Yeh kamzori humne `RESULTS.md` mein likhi hai.

**Bara model kyun nahi lagaya?**
YOLOv8s try kiya. Woh 1 second mein sirf 1.4 frames dekhta hai, live ke liye bohat slow.

**Kya model khud train kiya?**
Nahi. YOLOv8n aur face recognition dono pehle se trained hain. Hamara kaam rules, seat zones, testing aur sab ko jorna hai.

**Proposal mein MediaPipe tha, yahan kyun nahi?**
CV project mein `face_recognition` aur YOLO use ho chuke the aur un ke test bhi hain. Is liye wohi rakhe.

**Extra person wala alert kahan hai?**
Woh humne project se nikal diya. Sirf phone aur seat left hain.

**Photo aur video save hoti hai?**
Service koi video ya photo disk par save nahi karti. Student ki photo se sirf 128 numbers bante hain. Alert ke saath ek choti tasveer backend ko jati hai. Purana `monitor.py` tasveer `snapshots` folder mein rakhta hai, jo GitHub par nahi jata.

**Koi printed photo dikha de to?**
System dhoka kha sakta hai. Is liye darwaze par invigilator khud bhi dekhta hai.

**Kya system batata hai ke student ne cheating ki?**
Nahi. Woh sirf ek lamha dikhata hai. Faisla teacher karta hai.

**Result kitna acha hai?**
Teen choti videos par koi ghalat alert nahi aaya. Seat left 5 mein se 5 baar pakra, seat 2 ka phone 5 mein se 4 baar, seat 3 ka phone 5 mein se 2 baar. Settings bhi inhi videos par chuni gayi thin, is liye nayi videos par test zaroori hai. Yeh baat khud sach sach bata dein.
