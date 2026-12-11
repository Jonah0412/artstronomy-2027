// Three Nights: the programme, the speaker planets and one real constellation per night. From test page v12.
// Each item is [time, title, isTalk?, talkTitle?]. The timeline runs star to star in time order.
export const DAYS=[
 {label:'Fri 18 Dec',h:'Night <em>one</em>',items:[['10:45 AM','Guest arrival'],['11:00 AM','Merchandise booth opens'],['11:15 AM','Opening ceremony',1],['12:00 PM',"Lecturer's marking session"],['3:00 PM','Networking'],['4:00 PM','Student sharing session'],['6:00 PM','Group photo'],['7:45 PM','Closing for day 1'],['8:00 PM','End of day 1']]},
 {label:'Sat 19 Dec',h:'Night <em>two</em>',items:[['11:00 AM','Guest arrival'],['11:30 AM','Talk by Mr Elvis',1,'Fleak Movie: Behind the Scenes'],['12:30 PM','Q&A session'],['2:00 PM','Talk by Mr Qua',1,'Astrophotography & Astronomy'],['3:00 PM','Networking'],['6:00 PM','Group photo'],['7:45 PM','Closing'],['8:00 PM','End of day 2']]},
 {label:'Sun 20 Dec',h:'Night <em>three</em>',items:[['11:00 AM','Guest arrival'],['3:00 PM','Talk by Mr Eugene Foo',1,'Just Play! - Let Wonder Work'],['5:00 PM','Networking'],['5:30 PM','Student sharing session'],['6:00 PM','Group photo'],['7:45 PM','Closing'],['8:00 PM','Packing and dismantling']]},
];

// poster and video stay empty until Jonah has real files: the panel shows the poster first, then a video, then the talk text with an animated visual
export const SPEAKERS=[{d:1,i:1,name:'Mr Elvis',c:'#ff6b5b',motif:'film',poster:'',video:''},{d:1,i:3,name:'Mr Qua',c:'#a7c2f5',motif:'trails',poster:'',video:''},{d:2,i:1,name:'Mr Eugene Foo',c:'#ffd400',motif:'play',poster:'',video:''}];

// one real constellation per night, star positions projected from their right ascension and declination
// (box is 2.2:1, so 1% of width = 2.2% of height). ex = the rest of the figure, drawn after the main line
export const CON=[
 {name:'Capricornus',stars:['Algedi','Dabih','Psi Cap','Omega Cap','Zeta Cap','Deneb Algedi','Nashira','Iota Cap','Theta Cap'],pts:[[78,8],[76.1,21.1],[60.3,82.4],[56.7,92],[34.8,65.7],[22,29],[26.4,32.1],[37.6,33.1],[47.8,35.4]],ex:[[8,1]]},
 {name:'Orion',stars:['Betelgeuse','Meissa','Bellatrix','Mintaka','Alnilam','Alnitak','Saiph','Rigel'],pts:[[40.1,18.8],[49.9,8],[54.7,23.3],[51.4,51.8],[49.3,55.7],[47.1,58.9],[43.7,92],[59.9,85.7]],ex:[[0,5],[3,7]]},
 {name:'Ursa Major',stars:['Alkaid','Mizar','Alioth','Megrez','Phecda','Merak','Dubhe'],pts:[[14.1,92],[24.3,54.1],[37.3,47.1],[54,39.9],[63.4,62.4],[85.9,44.3],[85.1,8]],ex:[[6,3]]}];
