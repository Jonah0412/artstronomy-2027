// The ARTStronomy sticker pack: names, which action awards which sticker, and the mystery sticker.
export const STK=['Idea!','a / a spacing','Workload','100kg hammer','Ctrl + Z','Layer 1–4','Tablet & coffee','Sunglasses alert','Sparkle mode','Palette nap','COFFEE',"DUE o'clock",'DEADLINE SOON!','click… click…','ERROR 404','Croc plane'];
export const AWARD={star:1,gate:9,'Branding':2,'Branding+':10,'Advertising':8,'Advertising+':15,'Web Design':14,'Web Design+':5,'Animation':6,'Animation+':6,'Publishing':7,'Publishing+':3,day0:12,day1:11,day2:13,ship:4};
// sticker 16 (the crocodile plane) is the mystery sticker: it stays hidden until the other 15 are found
export const MYST = 16;

import { asset } from '../core.js';
export const stImg = (n) => asset(`st/still-${String(n).padStart(2, '0')}.webp`);
