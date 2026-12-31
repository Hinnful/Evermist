'use strict';
// areas.js — areas joined, cut from one another and crossed: the outside package that reckons it (lib/polygon-clipping), as the app's
// code takes it. Rings go in and come out as [x, y] pairs. ⚠ It throws on what it cannot reckon.
const _kitAreas = () => (typeof polygonClipping !== 'undefined' ? polygonClipping : require('polygon-clipping'));
const kitAreas = Object.fromEntries(['union', 'difference', 'intersection', 'xor'].map(k => [k, (...rings) => _kitAreas()[k](...rings)]));
if (typeof kit !== 'undefined') kit.areas = kitAreas;

if (typeof module !== 'undefined' && module.exports) module.exports = kitAreas;
