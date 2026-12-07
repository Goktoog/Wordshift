// Use an authored sentence only while the current archive meaning still matches.
const examples=[
 ['prevent','önlemek','The coating helps ___ corrosion.','A warm coat can help ___ heat loss.'],
 ['reduce','azaltmak','The filter can ___ noise in the signal.','Cycling can ___ travel costs.'],
 ['observe','gözlemlemek','Researchers ___ the cells under a microscope.','From the window we can ___ birds.'],
 ['protect','korumak','These layers ___ the cells from damage.','Gloves ___ your hands from the cold.'],
 ['improve','geliştirmek','The team hopes to ___ the design of the sensor.','We practise every day to ___ our English.'],
 ['compare','karşılaştırmak','Researchers ___ the results of both trials.','We ___ prices before booking a room.'],
 ['provide','sağlamak','These measurements ___ evidence of warming.','The hosts ___ towels for their guests.'],
 ['contain','içermek','The samples ___ traces of iron.','These snacks ___ nuts.'],
 ['support','desteklemek','The measurements ___ the proposed explanation.','My friends ___ my decision.']
];
export function contextPrompt(item,science){
 const row=examples.find(([word,meaning])=>item.front.toLowerCase()===word&&item.back.toLocaleLowerCase('tr').split(/[,;/]/).some(part=>part.trim()===meaning));
 return row?.[science?2:3];
}
