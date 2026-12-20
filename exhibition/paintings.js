// Coordinates locate the canvas inside each unmodified IvosArt photograph.
// Each camera target follows a particular brush stroke as the lens passes through.
export const works = [
 { title:'Crossing',slug:'crossing',year:'2024',medium:'Acrylic on canvas',size:'70 × 90 cm',
   line:'Two forces meet, and neither yields.',alt:'Broad orange and black strokes cross on a white field.',
   rect:[53,45,524,717], focus:[.54,.48], wash:[123,58,18] },
 { title:'Tempest',slug:'tempest',year:'2023',medium:'Acrylic & mixed media',size:'70 × 90 cm',
   line:'Weather with a temper. Silver and blood, refusing to settle.',alt:'Silver arcs curl over a dark swirl threaded with red.',
   rect:[61,59,683,926],focus:[.48,.46],wash:[57,66,87] },
 { title:'Crimson Ascent',slug:'crimson-ascent',year:'2024',medium:'Acrylic on canvas',size:'60 × 80 cm',
   line:'Red climbing out of its own wreckage.',alt:'Scarlet and broken black marks rise through the white canvas.',
   rect:[42,47,461,632],focus:[.52,.55],wash:[125,28,21] },
 { title:'Cacophony',slug:'cacophony',year:'2023',medium:'Mixed media',size:'90 × 120 cm',
   line:'Every voice at once — and somehow, a chord.',alt:'Gold, charcoal and traces of red gather in a dense knot of paint.',
   rect:[158,130,981,1316],focus:[.491,.43],wash:[174,93,13] },
 { title:'Resonance',slug:'resonance',year:'2024',medium:'Acrylic on canvas',size:'60 × 90 cm',
   line:'A struck note you can see before you hear it.',alt:'Bright yellow ribbons cut across loose upright grey strokes.',
   rect:[50,55,518,776],focus:[.51,.49],wash:[90,80,40] },
 { title:'First Light',slug:'first-light',year:'2024',medium:'Acrylic on canvas',size:'60 × 80 cm',
   line:'The quietest violence in the room.',alt:'Soft gold and grey brush marks open out over a pale ground.',
   rect:[88,74,474,620],focus:[.47,.50],wash:[138,112,70] }
].map((w,i)=>({...w,src:'/images/work-0'+(i+1)+'.jpg',href:'https://ivosart.com/artworks/'+w.slug+'/',ask:'https://ivosart.com/?work='+encodeURIComponent(w.title)+'#inquire'}))
