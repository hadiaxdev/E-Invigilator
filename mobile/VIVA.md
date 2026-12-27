# Viva notes: mobile app

## Ek line mein

Yeh React Native aur Expo ki app hai jis se invigilator exam shuru karta hai, darwaze par chehra check karta hai, hall ka camera dekhta hai aur alerts par faisla karta hai. Admin isi app se students, exams aur invigilators bhi sambhalta hai.

## Data ka rasta

```
Mobile app  ->  Express backend  ->  MongoDB
                      |
                      ->  AI service (Python)  ->  hall ka camera
```

App kabhi seedha AI ya database se baat nahi karti. Sab kuch backend se guzarta hai.

## Do alag camere

- **Darwaze par:** phone ka apna camera. Ek photo le kar backend ko bhejta hai.
- **Hall mein:** laptop ka camera. Phone par sirf us ki tasveer nazar aati hai, har second nayi.

## Screens

| File (`src/app/`) | Screen |
|---|---|
| `login.jsx` | login aur server ka address |
| `index.jsx` | pehli screen: invigilator ke exams, ya admin ka overview |
| `exam/[examId]/index.jsx` | start, end, baqi waqt, kaun andar aaya |
| `exam/[examId]/consent.jsx` | camera se pehle students ki ijazat |
| `exam/[examId]/door.jsx` | face check |
| `exam/[examId]/hall.jsx` | live camera aur seats |
| `exam/[examId]/alerts.jsx` | alerts ki list |
| `door.jsx`, `hall.jsx` | neeche wale tabs: sahi exam khud chunte hain |
| `alerts.jsx` | tab: invigilator ke sab exams ke alerts |
| `alert/[alertId].jsx` | ek alert: tasveer, confirm ya dismiss |

Sirf admin ke liye (`src/app/admin/`):

| File | Screen |
|---|---|
| `exams.jsx` | sab exams: chal rahe, aane wale, purane |
| `students.jsx`, `student.jsx` | students ki list, naya student, badalna, delete |
| `face.jsx` | student ke chehre ki photos |
| `exam.jsx` | exam banana ya badalna, students aur seats |
| `invigilators.jsx`, `invigilator.jsx` | invigilator ke accounts, on ya off |
| `records.jsx` | sab alerts aur entry records, filters ke saath |
| `charts.jsx` | teen charts |

Admin ka menu `src/components/SideBar.jsx` mein hai. Woh `Animated` se bayen taraf se andar aata hai.

Invigilator ke char tabs `src/components/TabBar.jsx` mein hain. Colours aur fonts `src/components/theme.js` mein hain, taake ek jagah badalne se poori app badal jaye.

## Face check ka safar

1. `CameraView` photo leta hai.
2. `photo.js` photo ko chhota karta hai (900 pixel) aur base64 text banata hai. Phir phone se photo delete kar deta hai.
3. `api.js` yeh text `POST /entries/check` par bhejta hai.
4. Backend AI se poochta hai aur jawab deta hai: `AUTHORIZED`, `NOT_ON_LIST` ya `NO_FACE`.
5. App naam aur seat dikhati hai. Invigilator chahe to faisla badal sakta hai (manual override).

## Mumkin sawal

**React Native aur React mein kya farq hai?**
Soch ek hi hai: components, props, state. React browser mein `<div>` banata hai, React Native phone ke asli `View` aur `Text` banata hai.

**Expo kya hai?**
React Native ke upar tools ka set. Camera, sound aur secure storage tayyar milte hain, aur Expo Go se app baghair Android Studio ke phone par chalti hai.

**`[examId]` file ke naam mein kyun hai?**
Yeh expo-router hai. File ka naam hi screen ka address hai, aur brackets ka matlab hai ke yeh hissa badalta rehta hai. `useLocalSearchParams` se id milti hai.

**App ko laptop ka address kaise pata chalta hai?**
Phone app ko laptop se hi download karta hai, to Expo ko laptop ka address pata hota hai. App usi address par port 5000 laga deti hai. `localhost` phone par kaam nahi karta, kyun ke phone par us ka matlab phone khud hai.

**Alert phone tak kaise aata hai?**
App har 5 second baad backend se naye alerts poochti hai. Isay polling kehte hain. Is liye app khuli honi chahiye. Band app ke liye push notifications lagani parengi.

**Do tarah ke alert kaunse hain?**
Phone nazar aaye: siren, vibration aur upar laal box jo khud band karna parta hai. Seat khali ho: ek halki awaaz aur upar ek line jo khud chali jati hai.

**Seat map ke rang kya batate hain?**
Hara: student seat par hai. Peela: seat khali hai, kitne second se yeh bhi likha hai. Laal: is seat ka alert abhi dekhna baqi hai, us par tap karne se tasveer khulti hai. Rang ke saath lafz bhi likha hai, taake sirf rang par bharosa na ho.

**App ko kaise pata chalta hai ke admin hai ya invigilator?**
Login par backend user ka `role` bhejta hai. `Stack.Protected` admin ki screens sirf admin ke liye banata hai. Asal hifazat backend mein hai: `adminOnly` doosre ko 403 deta hai, chahe koi app badal de.

**Student ka chehra kaise register hota hai?**
Admin 3 se 5 photos leta hai. Phone unhein chhota kar ke backend ko bhejta hai, AI un se 128 numbers banata hai, aur sirf numbers save hote hain. App phone par apni temporary copy delete kar deti hai. Gallery ki asli photo ko nahi chherti.

**Kya laptop ke baghair app chalti hai?**
Nahi. Backend, database aur AI laptop par chalte hain. Laptop on ho aur usi Wi-Fi par ho to admin phone se kahin bhi hall mein kaam kar sakta hai. Har jagah se chalane ke liye backend ko kisi online server par rakhna parega.

**Login ka token kahan rehta hai?**
`SecureStore` mein, jo phone ki encrypted jagah hai. 12 ghante baad token khatam ho jata hai aur dobara login karna parta hai.

**AI band ho to exam ruk jayega?**
Nahi. Invigilator student card dekh kar list se naam chunta hai. Record mein likha jata hai ke faisla invigilator ka tha.

**Kya app kehti hai ke student ne cheating ki?**
Nahi. Woh sirf ek lamha dikhati hai. "Confirm" ka matlab hai ke is par baad mein baat karni hai.

**`useLoad` kya karta hai?**
Screen khulne par data mangwata hai, har kuch second baad dobara, aur screen band hone par ruk jata hai.

**Kya app mein koi kami hai?**
Haan. App band ho to alert nahi aata, AI ek waqt mein ek hi hall dekhta hai, aur chehre ki printed photo face check ko dhoka de sakti hai. Is liye invigilator khud bhi dekhta hai.
