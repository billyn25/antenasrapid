// Los nombres de catálogo con artículo pospuesto se muestran de forma natural en el enlace.
export const homeTownLabel=name => 'Antenista en '+String(name).replace(/^(.*), (El|La|Los|Las)$/u,'$2 $1');
