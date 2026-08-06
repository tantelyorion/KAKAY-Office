/* icons.js — Bibliothèque d'icônes vectorielles pour KAKAY Office.
 *
 * KAKAY Office est 100 % hors ligne : impossible de charger la police/kit
 * FontAwesome depuis un CDN (aucun accès réseau, par conception de la suite).
 * Cette bibliothèque reprend le même principe que le mode "SVG + JS" de
 * FontAwesome (des balises <i data-icon="nom"></i> transformées en <svg>
 * inline au chargement) avec un jeu d'icônes dessiné pour KAKAY Office,
 * afin de garder une suite strictement autonome (aucun fichier binaire de
 * police à embarquer). Utilisation identique à FontAwesome :
 *
 *   <i data-icon="bold"></i>
 *   <i data-icon="save" data-icon-size="18"></i>
 *
 * Si un vrai kit FontAwesome (SVG+JS ou CSS+webfonts) est un jour ajouté
 * dans src/core/vendor/fontawesome/, il suffit de charger son script avant
 * celui-ci : KakayIcons ne redéfinit jamais une icône déjà rendue.
 */
(function (global) {
  'use strict';

  // Chaque icône : viewBox 24x24, dessin "solid" (aplats) dans l'esprit
  // FontAwesome Free "solid", tracé à la main pour rester 100% local.
  const ICONS = {
    // ---- Édition / mise en forme ----
    bold: '<path d="M6 4h7.2a4.6 4.6 0 0 1 3.3 7.8A5 5 0 0 1 14 21H6a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Zm2.5 3v4.5H13a2.25 2.25 0 0 0 0-4.5H8.5Zm0 7.5V18H14a2.25 2.25 0 0 0 0-4.5H8.5Z"/>',
    italic: '<path d="M10 4h9v2.4h-3.1l-3 11.2H16V20H6.6v-2.4h3.2l3-11.2H10V4Z"/>',
    underline: '<path d="M6 3.5a1 1 0 0 1 1 1v6.6a5 5 0 0 0 10 0V4.5a1 1 0 1 1 2 0v6.6a7 7 0 0 1-14 0V4.5a1 1 0 0 1 1-1ZM4.5 19.5h15a1 1 0 1 1 0 2h-15a1 1 0 1 1 0-2Z"/>',
    strikethrough: '<path d="M3.5 11h17a1 1 0 1 1 0 2h-4.86c.53.62.86 1.35.86 2.2 0 2.4-2.24 4.3-5.6 4.3-2.53 0-4.6-1.02-5.55-2.6a1 1 0 1 1 1.72-1.02c.6 1 2 1.62 3.83 1.62 2.28 0 3.6-1.1 3.6-2.3 0-.9-.58-1.62-1.72-2.2H3.5a1 1 0 1 1 0-2Zm4.1-3.66C7.24 6.5 8.9 5 11.9 5c2.2 0 4.02.8 5.02 2.15a1 1 0 1 1-1.6 1.2C14.7 7.5 13.5 7 11.9 7c-2.02 0-2.9.9-2.9 1.62 0 .3.1.55.3.78H6.1c-.1-.3-.16-.63-.16-1.06Z"/>',
    'align-left': '<path d="M3 5h18v2H3V5Zm0 4.5h12v2H3v-2ZM3 13h18v2H3v-2Zm0 4.5h12v2H3v-2Z"/>',
    'align-center': '<path d="M3 5h18v2H3V5Zm3 4.5h12v2H6v-2ZM3 13h18v2H3v-2Zm3 4.5h12v2H6v-2Z"/>',
    'align-right': '<path d="M3 5h18v2H3V5Zm6 4.5h12v2H9v-2ZM3 13h18v2H3v-2Zm6 4.5h12v2H9v-2Z"/>',
    'align-justify': '<path d="M3 5h18v2H3V5Zm0 4.5h18v2H3v-2ZM3 13h18v2H3v-2Zm0 4.5h18v2H3v-2Z"/>',
    'list-ul': '<path d="M4 5.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Zm0 6a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Zm0 6a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3ZM8.5 6h12v2h-12V6Zm0 6h12v2h-12v-2Zm0 6h12v2h-12v-2Z"/>',
    'list-ol': '<path d="M3.3 4.8h1.9v4.1h-1V6.1h-.9V4.8Zm-.1 6.9h1.9c.5 0 .9.4.9.9v.5c0 .3-.1.5-.4.7.3.1.4.4.4.7v.6c0 .5-.4.9-.9.9H3.2v-1.1h1.5v-.4H3.6v-1h1.1v-.4H3.2v-1.4Zm.1 6.9h1.9v1h-1v.4h1v1h-1v.4h1v1H3.3v-3.8ZM8.5 6h12v2h-12V6Zm0 6h12v2h-12v-2Zm0 6h12v2h-12v-2Z"/>',
    indent: '<path d="M3 5h18v2H3V5Zm8 4.5h10v2H11v-2ZM3 13h18v2H3v-2Zm8 4.5h10v2H11v-2ZM3.5 9.3 7 12l-3.5 2.7V9.3Z"/>',
    outdent: '<path d="M3 5h18v2H3V5Zm8 4.5h10v2H11v-2ZM3 13h18v2H3v-2Zm8 4.5h10v2H11v-2ZM6.5 9.3 3 12l3.5 2.7V9.3Z"/>',
    'remove-format': '<path d="M3.3 4.3 19.7 20.7l-1.4 1.4-3.2-3.2H6a1 1 0 0 1-1-1v-.2c0-.2.1-.4.2-.6L9 11.6 1.9 5.7l1.4-1.4Zm7.6 8.4-3.6 4.9H14L10.9 12.7ZM8 4h13v2h-6.6l-1.9 2.6-1.5-1.5L12.4 4H8Z"/>',
    'text-height': '<path d="M4 4h9v2H4V4Zm0 4h9v2H4V8Zm0 4h6v2H4v-2Zm14-6.5 3.5 5H19v6h-2v-6h-2.5l3.5-5Z"/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.2 0-.8.7-1.5 1.5-1.5H16a5 5 0 0 0 5-5c0-3.9-4-7-9-7Zm-5 8a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm3-4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm3 4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Z"/>',
    eraser: '<path d="m16.2 3.5 4.3 4.3a1.5 1.5 0 0 1 0 2.1l-8 8H8l-4.5-4.5a1.5 1.5 0 0 1 0-2.1L14.1 3.5a1.5 1.5 0 0 1 2.1 0ZM7.6 15.4h4.5l3.6-3.6-4.5-4.5-6 6 2.4 2.4v-.3Zm-2.8 5.1h13v2h-13v-2Z"/>',
    'font-case': '<path d="M4 5h9v2H9.5v12h-2V7H4V5Zm14.5 4a3.5 3.5 0 0 0-3.5 3.5v.1a3.5 3.5 0 1 0 3.9 4.9v1h2v-9h-2v.9A3.5 3.5 0 0 0 18.5 9Zm.3 2a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6Z"/>',

    // ---- Objets / insertion ----
    table: '<path d="M3.5 4h17a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-17a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Zm1 2v3.2h6.2V6H4.5Zm8.2 0v3.2h6.8V6h-6.8Zm-8.2 5.2v3.1h6.2v-3.1H4.5Zm8.2 0v3.1h6.8v-3.1h-6.8Zm-8.2 5.1V18h6.2v-2.7H4.5Zm8.2 0V18h6.8v-2.7h-6.8Z"/>',
    image: '<path d="M4.5 4h15a1.5 1.5 0 0 1 1.5 1.5v13a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5v-13A1.5 1.5 0 0 1 4.5 4ZM5 17.6h14L14.6 12l-3 3.7-2.2-2.3L5 17.6ZM8 10a1.7 1.7 0 1 0 0-3.4A1.7 1.7 0 0 0 8 10Z"/>',
    link: '<path d="M10.6 13.4a1 1 0 0 1 0-1.4l3.3-3.3a3.6 3.6 0 1 1 5.1 5.1l-2.2 2.2a1 1 0 1 1-1.4-1.4l2.2-2.2a1.6 1.6 0 1 0-2.3-2.3l-3.3 3.3a1 1 0 0 1-1.4 0Zm2.8-2.8a1 1 0 0 1 0 1.4l-3.3 3.3a3.6 3.6 0 1 1-5.1-5.1l2.2-2.2a1 1 0 1 1 1.4 1.4l-2.2 2.2a1.6 1.6 0 1 0 2.3 2.3l3.3-3.3a1 1 0 0 1 1.4 0Z"/>',
    'page-break': '<path d="M4 4h16v2H4V4Zm2 5h5v2H6V9Zm7 0h5v2h-5V9ZM3 13.5h1.6l1.7 2.3 1.7-2.3H9.6l-2.6 3.3 2.7 3.4H8L6.2 18l-1.8 2.2H2.7l2.7-3.4L3 13.5Zm8.5 0H21v2h-9.5v-2Zm0 3.4H21v2h-9.5v-2Z"/>',
    'table-of-contents': '<path d="M4 5h3v3H4V5Zm5 .5h11v2H9v-2ZM4 10.5h3v3H4v-3Zm5 .5h11v2H9v-2ZM4 16h3v3H4v-3Zm5 .5h11v2H9v-2Z"/>',
    footnote: '<path d="M4 5h16v2H4V5Zm0 4h16v2H4V9Zm0 4h9v2H4v-2Zm12.7-.2 1 1.8 2-.2-1.4 1.5 1 1.9-1.9-.9-1.4 1.4.2-2-1.8-1 2-.6.3-1.9Z"/>',
    minus: '<path d="M4 11h16v2H4z"/>',
    omega: '<path d="M8.3 5.2C6 6.7 4.6 9.2 4.6 12c0 3.6 2.4 6.4 5.5 7.1v-2.2c-1.8-.6-3-2.5-3-4.9 0-2.9 1.8-5.1 4-5.9V5.2A7 7 0 0 0 8.3 5.2Zm7.4 0v.9c2.2.8 4 3 4 5.9 0 2.4-1.2 4.3-3 4.9v2.2c3.1-.7 5.5-3.5 5.5-7.1 0-2.8-1.4-5.3-3.7-6.8h-2.8ZM4 19.1h16v2H4v-2Z"/>',
    'file-pdf': '<path d="M6 2h8l5 5v13a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 3 19.5v-16A1.5 1.5 0 0 1 4.5 2H6Zm7.5 1.3V8H18l-4.5-4.7ZM6.7 12.3h1.7c1 0 1.7.7 1.7 1.7s-.7 1.7-1.7 1.7h-.7v1.8H6.7v-5.2Zm1 1v1.3h.6c.4 0 .6-.3.6-.6 0-.4-.2-.7-.6-.7h-.6Zm3.5-1h1.6c1.5 0 2.5 1 2.5 2.6s-1 2.6-2.5 2.6h-1.6v-5.2Zm1 1v3.2h.5c.9 0 1.5-.6 1.5-1.6s-.6-1.6-1.5-1.6h-.5Zm4-1h3v1h-2v1.1h1.8v1H16v2.1h-1v-5.2Z"/>',
    'file-export': '<path d="M6 2h8l5 5v13a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 3 19.5v-16A1.5 1.5 0 0 1 4.5 2H6Zm7.5 1.3V8H18l-4.5-4.7ZM8 12.5h5v-2l3.5 3.3L13 17v-2H8v-2.5Z"/>',
    'file-word': '<path d="M6 2h8l5 5v13a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 3 19.5v-16A1.5 1.5 0 0 1 4.5 2H6Zm7.5 1.3V8H18l-4.5-4.7ZM6.6 12h1.5l.9 3.9.9-3.9h1.2l.9 3.9.9-3.9h1.5l-1.6 6H11l-.9-3.8-.9 3.8H7.6l-1.6-6Z"/>',
    print: '<path d="M6.5 2.5h11a1 1 0 0 1 1 1V8h1.5A2 2 0 0 1 22 10v6a2 2 0 0 1-2 2h-1.5v2.5a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1V18H4a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2h1.5V3.5a1 1 0 0 1 1-1ZM7 4.5V8h10V4.5H7Zm0 11.5v4.5h10V16H7Zm-1.3-4.3a1.2 1.2 0 1 0 0-2.4 1.2 1.2 0 0 0 0 2.4Z"/>',

    // ---- Fichier / actions générales ----
    save: '<path d="M5 3h11.2L20 6.8V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm1.5 2v4.5h8.7V5H6.5ZM6.7 13v6h10.6v-6H6.7Z"/>',
    'folder-open': '<path d="M3 6a2 2 0 0 1 2-2h4.4l2 2H19a2 2 0 0 1 2 2v1H8.2a2 2 0 0 0-1.9 1.4L4.2 16H3V6Zm1.6 12.6 2.2-6.8a1 1 0 0 1 1-.7H21a1 1 0 0 1 1 1.3l-2.2 6.8a1 1 0 0 1-1 .7H4.6a1 1 0 0 1-1-1.3Z"/>',
    house: '<path d="M12 3.2a1 1 0 0 1 .64.23l8 6.8A1 1 0 0 1 21 11v9a1 1 0 0 1-1 1h-4.5a1 1 0 0 1-1-1v-5.5h-5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-9a1 1 0 0 1 .36-.77l8-6.8A1 1 0 0 1 12 3.2Z"/>',
    plus: '<path d="M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7V4Z"/>',
    'plus-square': '<path d="M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm6 4v4H7v2h4v4h2v-4h4v-2h-4V7h-2Z"/>',
    xmark: '<path d="M6.4 5 12 10.6 17.6 5 19 6.4 13.4 12 19 17.6 17.6 19 12 13.4 6.4 19 5 17.6 10.6 12 5 6.4 6.4 5Z"/>',
    check: '<path d="M9.5 16.2 5.3 12l-1.4 1.4L9.5 19 20.1 8.4l-1.4-1.4z"/>',
    trash: '<path d="M9 3h6l.7 1.5H20V6h-1.1l-.9 13.2A2 2 0 0 1 16 21H8a2 2 0 0 1-2-1.8L5.1 6H4V4.5h4.3L9 3Zm-.9 6.1.6 8.3h1l-.3-8.3H8.1Zm3.4 0 .1 8.3h1l.1-8.3h-1.2Zm3.4 0-.3 8.3h1l.6-8.3h-1.3Z"/>',
    search: '<path d="M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14Zm0 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm7.2 11.4 3.4 3.4-1.4 1.4-3.4-3.4 1.4-1.4Z"/>',
    'chevron-up': '<path d="m12 8 6.5 6.5-1.4 1.4L12 10.8l-5.1 5.1-1.4-1.4L12 8Z"/>',
    'chevron-down': '<path d="m12 16-6.5-6.5 1.4-1.4L12 13.2l5.1-5.1 1.4 1.4L12 16Z"/>',
    undo: '<path d="M7.8 6.8 4 10.6l3.8 3.8V11.6h6.4a3.9 3.9 0 1 1 0 7.8H9v2h5.2a5.9 5.9 0 1 0 0-11.8H7.8V6.8Z"/>',
    redo: '<path d="M16.2 6.8 20 10.6l-3.8 3.8V11.6H9.8a3.9 3.9 0 1 0 0 7.8H15v2H9.8a5.9 5.9 0 1 1 0-11.8h6.4V6.8Z"/>',
    moon: '<path d="M20.7 14.9A8.6 8.6 0 0 1 9.1 3.3 9 9 0 1 0 20.7 15Z"/>',
    sun: '<path d="M12 5.5a1 1 0 0 1-1-1V2.8a1 1 0 1 1 2 0v1.7a1 1 0 0 1-1 1Zm0 15.7a1 1 0 0 1-1-1v-1.7a1 1 0 1 1 2 0v1.7a1 1 0 0 1-1 1ZM4.2 6l1.2 1.2a1 1 0 1 1-1.4 1.4L2.8 7.4A1 1 0 1 1 4.2 6Zm12.4 12.4 1.2 1.2a1 1 0 0 1-1.4 1.4l-1.2-1.2a1 1 0 0 1 1.4-1.4ZM2.8 16.6a1 1 0 0 1 1.4 0L5.4 17.8A1 1 0 1 1 4 19.2L2.8 18a1 1 0 0 1 0-1.4Zm14.6-11 1.2-1.2a1 1 0 1 1 1.4 1.4L18.8 7a1 1 0 1 1-1.4-1.4ZM3.5 11a1 1 0 0 1 1 1 1 1 0 0 1-1 1H1.8a1 1 0 1 1 0-2H3.5Zm18.7 0a1 1 0 0 1 1 1 1 1 0 0 1-1 1h-1.7a1 1 0 1 1 0-2h1.7ZM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10Z"/>',
    expand: '<path d="M4 4h6v2H6v4H4V4Zm10 0h6v6h-2V6h-4V4ZM4 14h2v4h4v2H4v-6Zm14 4v-4h2v6h-6v-2h4Z"/>',
    compress: '<path d="M9 4v5H4V7h3V4h2Zm6 0h2v3h3v2h-5V4ZM4 15h5v5H7v-3H4v-2Zm11 5v-5h5v2h-3v3h-2Z"/>',
    ruler: '<path d="M3 15.5 15.5 3l5.5 5.5L8.5 21 3 15.5Zm4.7-1.9 1.4-1.4 1.4 1.4-1.4 1.4-1.4-1.4Zm2.9-2.9 1.4-1.4 1.4 1.4-1.4 1.4-1.4-1.4Zm2.9-2.9 1.4-1.4 1.4 1.4-1.4 1.4L13.5 7.8Z"/>',
    'magnifying-glass-plus': '<path d="M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14Zm0 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm-1 1.5h2V10h2.5v2H12v2.5h-2V12H7.5v-2H10V7.5Zm8.2 9.9 3.4 3.4-1.4 1.4-3.4-3.4 1.4-1.4Z"/>',
    'magnifying-glass-minus': '<path d="M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14Zm0 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm-3.5 4h7v2h-7v-2Zm10.7 7.4 3.4 3.4-1.4 1.4-3.4-3.4 1.4-1.4Z"/>',

    // ---- Tableur (Ka Calc) ----
    'table-cells': '<path d="M3.5 4h17a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-17a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Zm1 2v3.2h6.2V6H4.5Zm8.2 0v3.2h6.8V6h-6.8Zm-8.2 5.2v3.1h6.2v-3.1H4.5Zm8.2 0v3.1h6.8v-3.1h-6.8Zm-8.2 5.1V18h6.2v-2.7H4.5Zm8.2 0V18h6.8v-2.7h-6.8Z"/>',
    'table-rows': '<path d="M3 4h18v5H3V4Zm0 6.5h18v3H3v-3ZM3 15h18v5H3v-5Z"/>',
    'table-columns': '<path d="M4 3h5v18H4V3Zm6.5 0h3v18h-3V3ZM15 3h5v18h-5V3Z"/>',
    'object-group': '<path d="M4 4h9v2H6v7H4V4Zm16 0v9h-2V6h-7V4h9ZM4 13h9v2H6v3h7v-3h2v5H4v-7Zm11 0h5v7h-5v-7Z"/>',
    lock: '<path d="M12 2a4.5 4.5 0 0 0-4.5 4.5V9H6a1.5 1.5 0 0 0-1.5 1.5v9A1.5 1.5 0 0 0 6 21h12a1.5 1.5 0 0 0 1.5-1.5v-9A1.5 1.5 0 0 0 18 9h-1.5V6.5A4.5 4.5 0 0 0 12 2Zm0 2a2.5 2.5 0 0 1 2.5 2.5V9h-5V6.5A2.5 2.5 0 0 1 12 4Zm0 9a1.5 1.5 0 0 1 .8 2.8v1.7a.8.8 0 1 1-1.6 0v-1.7A1.5 1.5 0 0 1 12 13Z"/>',
    'lock-open': '<path d="M17.5 2A4.5 4.5 0 0 0 13 6.5V9H6a1.5 1.5 0 0 0-1.5 1.5v9A1.5 1.5 0 0 0 6 21h12a1.5 1.5 0 0 0 1.5-1.5v-9A1.5 1.5 0 0 0 18 9h-3V6.5a2.5 2.5 0 1 1 5 0V8h2V6.5A4.5 4.5 0 0 0 17.5 2ZM12 13a1.5 1.5 0 0 1 .8 2.8v1.7a.8.8 0 1 1-1.6 0v-1.7A1.5 1.5 0 0 1 12 13Z"/>',
    function: '<path d="M14.5 3.3c-2.4 0-3.9 1.5-4.3 4L10 9H7.5v2H9.7l-.8 6.4c-.2 1.6-.7 2-1.4 2a2 2 0 0 1-1.2-.5l-1 1.7A4 4 0 0 0 8 21.7c2.2 0 3.6-1.5 4-4.3l.8-6.4h2.7V9h-2.5l.2-1.4c.2-1.4.7-2.3 1.6-2.3.5 0 .9.2 1.3.5l1-1.7a3.9 3.9 0 0 0-2.6-.8ZM14 13l2 4-2 4h2.3l1-2.2 1 2.2H21l-2-4 2-4h-2.3l-1 2.1-1-2.1H14Z"/>',
    filter: '<path d="M3 4h18l-7 8.5V19l-4 2v-8.5L3 4Z"/>',
    'sort-up': '<path d="M12 4 6.5 10h11L12 4Zm-6 9h12v2H6v-2Zm0 4.5h8V19H6v-1.5Z"/>',
    'sort-down': '<path d="M12 20 6.5 14h11L12 20Zm-6-15h12v2H6V5Zm0 4.5h8V11H6V9.5Z"/>',
    'chart-column': '<path d="M4 3h2v18H4V3Zm4.5 8H11v10H8.5V11Zm5-5h2.5v15H13.5V6ZM18 13h2.5v8H18v-8Z"/>',
    'chart-line': '<path d="M4 3h2v16h15v2H4V3Zm3.3 12.4 4-4.7 3 2.3 5-6.4 1.6 1.2-6.4 8.2-3-2.3-3 3.5-1.2-1.8Z"/>',
    download: '<path d="M11 3h2v9.2l3.1-3.1 1.4 1.4L12 15l-5.5-4.5 1.4-1.4L11 12.2V3ZM5 18h14v2H5v-2Z"/>',
    upload: '<path d="M13 20.7h-2v-9.2l-3.1 3.1-1.4-1.4L12 8.6l5.5 4.6-1.4 1.4L13 11.5v9.2ZM5 5h14v2H5V5Z"/>',
    gear: '<path d="M12 2.5c.4 0 .8 0 1.2.1l.4 2a7 7 0 0 1 1.9.8l1.8-1 1.7 1.7-1 1.8c.4.6.6 1.2.8 1.9l2 .4c.1.4.1.8.1 1.2s0 .8-.1 1.2l-2 .4a7 7 0 0 1-.8 1.9l1 1.8-1.7 1.7-1.8-1a7 7 0 0 1-1.9.8l-.4 2c-.4.1-.8.1-1.2.1s-.8 0-1.2-.1l-.4-2a7 7 0 0 1-1.9-.8l-1.8 1-1.7-1.7 1-1.8a7 7 0 0 1-.8-1.9l-2-.4A9.4 9.4 0 0 1 2.5 12c0-.4 0-.8.1-1.2l2-.4c.2-.7.4-1.3.8-1.9l-1-1.8L6.1 5l1.8 1c.6-.4 1.2-.6 1.9-.8l.4-2c.4-.1.8-.1 1.2-.1Zm0 6a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z"/>',
    'circle-question': '<path d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm.1 14.5a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4ZM12 6c-2 0-3.4 1.1-3.8 2.9l1.9.5c.2-.9.8-1.4 1.8-1.4.9 0 1.6.5 1.6 1.3 0 .6-.3 1-1.1 1.6l-.5.3c-1 .7-1.5 1.4-1.5 2.7v.4h2v-.3c0-.8.3-1.1 1-1.6l.5-.4c1-.7 1.6-1.5 1.6-2.7C15.5 7.3 14.1 6 12 6Z"/>',
    ellipsis: '<path d="M6 10.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Zm6 0a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Zm6 0a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Z"/>',
    scissors: '<path d="M9.6 12 4 6.4 5.4 5 11 10.6 16.6 5 18 6.4 12.4 12l5.6 5.6-1.4 1.4L11 13.4 5.4 19 4 17.6 9.6 12ZM7 3.5a3 3 0 1 1 0 6 3 3 0 0 1 0-6Zm10 12a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z"/>',
    copy: '<path d="M8 2h9.5L21 5.5V17a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 17V3.5A1.5 1.5 0 0 1 8 2Zm.5 2v12h10V7h-4V4h-6ZM4.5 7H6v13.5h10V22H4.5A1.5 1.5 0 0 1 3 20.5v-12A1.5 1.5 0 0 1 4.5 7Z"/>',
    paste: '<path d="M9 2h6a1 1 0 0 1 1 1v1h1.5A1.5 1.5 0 0 1 19 5.5v15a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 20.5v-15A1.5 1.5 0 0 1 6.5 4H8V3a1 1 0 0 1 1-1Zm-1.5 4v13h9V6h-9ZM10 2.5h4V4h-4V2.5ZM7.5 9h9v1.6h-9V9Zm0 3.2h9v1.6h-9v-1.6Zm0 3.2h6v1.6h-6v-1.6Z"/>',

    // ---- Formes / dessin ----
    'shape-square': '<path d="M4 4h16v16H4V4Z"/>',
    'shape-circle': '<path d="M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17Z"/>',
    'shape-triangle': '<path d="M12 3.5 21.5 20h-19L12 3.5Z"/>',
    'shape-line': '<path d="M4.5 18.4 18.4 4.5l1.1 1.1L5.6 19.5l-1.1-1.1Z"/>',
    'shape-arrow': '<path d="M3 11h13.2l-4.1-4.1 1.4-1.4L20.6 12l-7.1 6.5-1.4-1.4 4.1-4.1H3v-2Z"/>',

    // ---- Ka Math / Ka Slider ----
    sigma: '<path d="M5 4h13.5v2.3H8L14 12l-6 5.7h10.5V20H5v-2l7-6.8-7-6.5V4Z"/>',
    'square-root': '<path d="M2.5 12.8h2.6l2.7 6.4L12.4 3h9.1v2h-7.7l-4.9 16-4-9.4H2.5v-1.8Z"/>',
    superscript: '<path d="M4 7h2.2l3 4.6L12.2 7h2.2l-4 6 4.2 6.3h-2.2l-3.2-4.9-3.2 4.9H3.8L8 13 4 7Zm12.3-2.8h5.9v1.3h-4v1.6h3.6v1.3h-3.6v.1c0 .8.6 1.1 1.7 1.1h1.9v1.3h-2.1c-2.1 0-3.4-.8-3.4-2.5v-3.2Z"/>',
    subscript: '<path d="M4 5h2.2l3 4.6L12.2 5h2.2l-4 6 4.2 6.3h-2.2l-3.2-4.9-3.2 4.9H3.8L8 11 4 5Zm12.3 10.2h5.9v1.3h-4v1.6h3.6v1.3h-3.6v.1c0 .8.6 1.1 1.7 1.1h1.9V22h-2.1c-2.1 0-3.4-.8-3.4-2.5v-4.3Z"/>',
    matrix: '<path d="M6 3H4v18h2v-1.6H5V4.6h1V3Zm14 0h-2v1.6h1v14.8h-1V21h2V3ZM9 8h2v2H9V8Zm0 6h2v2H9v-2Zm4-6h2v2h-2V8Zm0 6h2v2h-2v-2Z"/>',
    play: '<path d="M7 4.7c0-.9 1-1.4 1.7-.9l11 6.8a1 1 0 0 1 0 1.7l-11 6.9c-.7.4-1.7 0-1.7-.9V4.7Z"/>',
    presentation: '<path d="M3 4h18v13H3V4Zm2 2v9h14V6H5Zm5.5 12h3l1.5 3H9l1.5-3Z"/>',
    'text-box': '<path d="M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Zm2.5 4v1.6h4V16h1.8V9.6h4V8H6.5Z"/>',
    layers: '<path d="m12 2 9.5 5.5L12 13 2.5 7.5 12 2Zm-9.5 9L12 16.5 21.5 11l-9.5 5.5L2.5 11Zm0 4.5L12 21l9.5-5.5-1.5-.9-8 4.6-8-4.6-1.5.9Z"/>',
    'rotate-left': '<path d="M12 5V2L7 6l5 4V7a5 5 0 1 1-4.9 6.1l-1.96.4A7 7 0 1 0 12 5Z"/>',
    'rotate-right': '<path d="M12 5V2l5 4-5 4V7a5 5 0 1 0 4.9 6.1l1.96.4A7 7 0 1 1 12 5Z"/>',
    'file-plus': '<path d="M6 2h8l5 5v13a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 3 19.5v-16A1.5 1.5 0 0 1 4.5 2H6Zm7.5 1.3V8H18l-4.5-4.7ZM11 11h2v2.5h2.5v2H13V18h-2v-2.5H8.5v-2H11V11Z"/>',
    checkbox: '<path d="M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm0 2v14h14V5H5Z"/>',
    'checkbox-checked': '<path d="M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm5.2 13 8-8-1.4-1.4-6.6 6.6-2.8-2.8L6 12l4.2 4Z"/>',

    // ---- Ka Agenda ----
    calendar: '<path d="M7 2a1 1 0 0 1 1 1v1h8V3a1 1 0 1 1 2 0v1h1a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h1V3a1 1 0 0 1 1-1ZM5 10v10h14V10H5Zm2 3h4v4H7v-4Z"/>',
    clock: '<path d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm0 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm-1 2h2v5.6l4 2.3-1 1.7-5-2.9V6Z"/>',
    bell: '<path d="M12 2a2 2 0 0 1 2 2v.6A6.5 6.5 0 0 1 18.5 11v4l1.8 3.2a1 1 0 0 1-.9 1.5H4.6a1 1 0 0 1-.9-1.5L5.5 15v-4A6.5 6.5 0 0 1 10 2.6V2a2 2 0 0 1 2-2v2Zm-2.3 18h4.6a2.3 2.3 0 0 1-4.6 0Z"/>',
    tag: '<path d="M12.6 2.6 21 11l-9.4 9.4a2 2 0 0 1-2.8 0l-7.2-7.2a2 2 0 0 1 0-2.8L11 .8a2 2 0 0 1 1.6-.2ZM7 7a1.6 1.6 0 1 0 0 3.2A1.6 1.6 0 0 0 7 7Z"/>',
    'today-dot': '<path d="M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10Z"/>',
    'chevron-left': '<path d="m16 6-6.5 6.5L16 19l-1.4 1.4L7.2 12.5 14.6 4.6 16 6Z"/>',
    'chevron-right': '<path d="m8 6 6.5 6.5L8 19l1.4 1.4 7.4-7.9L9.4 4.6 8 6Z"/>',
  };

  function normalize(name) {
    return String(name || '').trim();
  }

  function svg(name, opts) {
    opts = opts || {};
    const size = opts.size || 16;
    const body = ICONS[normalize(name)];
    if (!body) return '';
    return `<svg class="k-icon" viewBox="0 0 24 24" width="${size}" height="${size}" fill="currentColor" aria-hidden="true" focusable="false">${body}</svg>`;
  }

  function renderAll(root) {
    (root || document).querySelectorAll('[data-icon]').forEach((el) => {
      const name = el.getAttribute('data-icon');
      const size = el.getAttribute('data-icon-size') || (el.dataset.iconSize) || undefined;
      if (el.dataset.iconRendered === name) return; // déjà rendu, évite tout re-render inutile
      const markup = svg(name, { size: size ? +size : undefined });
      if (markup) {
        el.innerHTML = markup;
        el.dataset.iconRendered = name;
        el.classList.add('k-icon-host');
      }
    });
  }

  function setIcon(el, name, size) {
    if (!el) return;
    el.setAttribute('data-icon', name);
    delete el.dataset.iconRendered;
    if (size) el.setAttribute('data-icon-size', size);
    renderAll(el.parentNode || document);
    if (el.dataset.iconRendered !== name) {
      // élément détaché du DOM au moment de l'appel : on rend directement
      const markup = svg(name, { size });
      if (markup) { el.innerHTML = markup; el.dataset.iconRendered = name; }
    }
  }

  global.KakayIcons = { svg, renderAll, setIcon, names: () => Object.keys(ICONS) };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => renderAll());
  } else {
    renderAll();
  }
})(window);
