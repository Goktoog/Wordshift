const rows=`borrow|ödünç almak|Can I borrow your pen?|Kalemini ödünç alabilir miyim?|lend|ödünç vermek|Can you lend me your pen?|Bana kalemini ödünç verebilir misin?
buy|satın almak|We buy bread here.|Ekmeği buradan satın alırız.|sell|satmak|They sell bread here.|Burada ekmek satarlar.
bring|getirmek|Please bring the box here.|Lütfen kutuyu buraya getir.|take|almak|Take an apple from the basket.|Sepetten bir elma al.
hear|duymak|I can hear the rain.|Yağmuru duyabiliyorum.|listen|dinlemek|Please listen to the rain.|Lütfen yağmuru dinle.
see|görmek|I can see the screen.|Ekranı görebiliyorum.|watch|izlemek|We watch the match together.|Maçı birlikte izliyoruz.
say|söylemek|Please say your name.|Lütfen adını söyle.|tell|söylemek|Please tell me your name.|Lütfen bana adını söyle.
learn|öğrenmek|I learn English at school.|Okulda İngilizce öğreniyorum.|teach|öğretmek|I teach English at school.|Okulda İngilizce öğretiyorum.
come|gelmek|Please come here.|Lütfen buraya gel.|go|gitmek|We go there on Sundays.|Pazarları oraya gideriz.
give|vermek|I give her a ticket.|Ona bir bilet veriyorum.|get|almak|I get a ticket from her.|Ondan bir bilet alıyorum.
lose|kaybetmek|I often lose my keys.|Anahtarlarımı sık sık kaybederim.|find|bulmak|Can you find your keys?|Anahtarlarını bulabilir misin?
remember|hatırlamak|I remember her birthday.|Onun doğum gününü hatırlıyorum.|remind|hatırlatmak|Please remind me tomorrow.|Lütfen yarın bana hatırlat.
wear|giymek|I wear my coat outside.|Dışarıda montumu giyerim.|carry|taşımak|I carry my coat on my arm.|Montumu kolumda taşırım.
wait|beklemek|We wait for the bus here.|Otobüsü burada bekleriz.|expect|ummak|I expect a reply soon.|Yakında bir yanıt almayı umuyorum.
rise|yükselmek|Prices rise in summer.|Fiyatlar yazın yükselir.|raise|kaldırmak|Please raise your hand.|Lütfen elini kaldır.
accept|kabul etmek|I accept your offer.|Teklifini kabul ediyorum.|except|dışında|Everyone came except Tom.|Tom dışında herkes geldi.
affect|etkilemek|Storms affect the harvest.|Fırtınalar hasadı etkiler.|effect|etki|Sleep has an effect on memory.|Uykunun hafıza üzerinde etkisi vardır.
advice|tavsiye|I need your advice.|Tavsiyene ihtiyacım var.|advise|tavsiye etmek|Doctors advise us to rest.|Doktorlar dinlenmemizi tavsiye ediyor.
quiet|sessiz|The street is quiet.|Sokak sessiz.|quite|oldukça|The street is quite busy.|Sokak oldukça kalabalık.
price|fiyat|What is the price of this bag?|Bu çantanın fiyatı nedir?|prize|ödül|She won a prize for her story.|Öyküsüyle bir ödül kazandı.
wide|geniş|The gate is wide enough for a car.|Kapı bir araba için yeterince geniş.|narrow|dar|The path is too narrow for a car.|Patika bir araba için fazla dar.
cheap|ucuz|This ticket is cheap.|Bu bilet ucuz.|expensive|pahalı|That ticket is expensive.|Şu bilet pahalı.
early|erken|We arrived early for the show.|Gösteriye erken geldik.|late|geç|The train arrived late.|Tren geç geldi.
full|dolu|The bottle is full.|Şişe dolu.|empty|boş|The bottle is empty.|Şişe boş.
near|yakın|The park is near my house.|Park evime yakın.|far|uzak|The airport is far from here.|Havaalanı buradan uzak.
fast|hızlı|The train is fast.|Tren hızlı.|slow|yavaş|The old bus is slow.|Eski otobüs yavaş.
above|yukarıda|Look at the shelf above the desk.|Masanın yukarısındaki rafa bak.|below|altında|The shoes are below the shelf.|Ayakkabılar rafın altında.
before|önce|Wash your hands before lunch.|Öğle yemeğinden önce ellerini yıka.|after|sonra|We walk after lunch.|Öğle yemeğinden sonra yürürüz.
push|itmek|Push the door to open it.|Kapıyı açmak için it.|pull|çekmek|Pull the door towards you.|Kapıyı kendine doğru çek.
open|açmak|Please open the window.|Lütfen pencereyi aç.|close|kapamak|Please close the window.|Lütfen pencereyi kapat.
ask|sormak|May I ask a question?|Bir soru sorabilir miyim?|answer|cevap|I know the answer.|Cevabı biliyorum.`;
const lookup=new Map();
const notes=[
 'Borrow diyen kişi ödünç alır. Lend diyen kişi eşyayı verir.',
 'Parayı ödeyen kişi buys, ürünü veren kişi sells.',
 'Bring hareketi konuşulan yere yöneltir. Take burada bir şeyi bulunduğu yerden almayı anlatır.',
 'Hear sesin kulağına gelmesini, listen dikkatini sese vermeni anlatır.',
 'See gözünün bir şeyi görmesidir. Watch bir süre boyunca izlemektir.',
 'Say söylenen söze odaklanır. Tell fiilinden sonra kime söylendiği doğrudan gelir: tell me.',
 'Öğrenci learns, öğretmen teaches.',
 'Come konuşulan yere doğru gelmeyi, go başka bir yere gitmeyi anlatır.',
 'Nesne give ile senden çıkar, get ile sana gelir.',
 'Lose ile bir şey elinden kaybolur. Find ile onu bulursun.',
 'Remember kendi hafızanla ilgilidir. Remind başka birine hatırlatmayı anlatır.',
 'Wear giysinin üzerinde olduğunu, carry onu taşıdığını söyler.',
 'Wait for birini veya bir şeyi beklemektir. Expect bir şeyin olacağını düşünmektir.',
 'Rise kendi kendine yükselmektir. Raise fiilinde kaldırılan bir nesne vardır.',
 'Accept bir fiildir. Except bir kişiyi ya da şeyi grubun dışında bırakır.',
 'Affect burada bir eylem, effect bu eylemin sonucunu anlatan isimdir.',
 'Advice isimdir. Advise birine tavsiyede bulunma eylemidir.',
 'Quiet ses düzeyini, quite bir özelliğin derecesini anlatır.',
 'Price satın alırken ödediğin tutar, prize kazandığın ödüldür.',
 'Wide iki kenar arasındaki mesafenin büyük, narrow küçük olduğunu söyler.',
 'Cheap düşük, expensive yüksek fiyatı anlatır.',
 'Early beklenen zamandan önce, late beklenen zamandan sonra demektir.',
 'Full içinde yer kalmadığını, empty içinde bir şey olmadığını anlatır.',
 'Near kısa, far uzun mesafeyi anlatır.',
 'Fast yüksek, slow düşük hızı anlatır.',
 'Bir nesne diğerinden yüksekteyse above, daha aşağıdaysa below kullanılır.',
 'Before bir olaydan önceyi, after sonrayı gösterir.',
 'Push nesneyi senden uzağa, pull sana doğru hareket ettirir.',
 'Open kapalı bir şeyi açar, close açıklığı kapatır.',
 'Ask soruyu sorma eylemidir. Answer bu örnekte verilen yanıtın adıdır.'
];
let index=0;
for(const line of rows.split('\n')){
 const r=line.split('|'),a=r.slice(0,4),b=r.slice(4);
 const note=notes[index++];lookup.set(a[0],[a,b,note]);lookup.set(b[0],[b,a,note]);
}
export function contrastFor(item){
 if(item?.type!=='word')return null;
 const pair=lookup.get(item.front.trim().toLowerCase());
 if(!pair)return null;
 const senses=item.back.toLocaleLowerCase('tr').split(/[,;/]/).map(s=>s.trim());
 return senses.includes(pair[0][1])?pair:null;
}
export function contrastText([a,b,note]){
 return a[0]+' = '+a[1]+'. '+b[0]+' = '+b[1]+'. '+(note||'')+' '+a[2]+' → '+a[3];
}
