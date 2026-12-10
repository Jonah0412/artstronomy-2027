// The Long Gallery reads the same roster as the website (data/creators.js).
// `url` turns a public path into a runtime URL: the app passes asset(), tests use the default.
import { CREATORS } from '../data/creators.js';

// Placeholder wall art by discipline, used until a student's own project image is supplied.
const CATEGORY_ART = {
  'Web Design': 'assets/project-web-publishing.webp',
  Animation: 'assets/project-animation.webp',
};
const DEFAULT_ART = 'assets/project-graphic-design.webp';

export function galleryCreators(url = (path) => `/${path}`) {
  return CREATORS.map((c) => ({
    id: c.id,
    name: c.name,
    category: c.category,
    discipline: c.discipline,
    projectTitle: c.projectTitle,
    image: url(c.projectImage || CATEGORY_ART[c.discipline] || DEFAULT_ART),
  }));
}
