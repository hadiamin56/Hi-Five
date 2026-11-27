/** Source photographs supplied by the client (assets/photos). The id is the public, stable handle used by content. */
export const PHOTOS: { id: string; file: string }[] = [
  ['hero-orchard', '01_high_density_apple_orchard'], ['apples-red', '02_red_apples'], ['walnuts', '03_walnuts'], ['cherries', '04_cherries'],
  ['kiwi-fruit', '05_kiwi_fruit'], ['persimmons', '06_persimmons'], ['plums', '07_plums'], ['nursery-plants', '08_fruit_plant_nursery'],
  ['trellis-system', '09_trellis_orchard_system'], ['drip-irrigation', '10_drip_irrigation'], ['pruning-training', '11_orchard_pruning_training'],
  ['orchard-bloom', '12_flowering_apple_orchard'], ['apples-on-tree', '13_apples_on_tree'], ['walnut-branch', '14_walnut_branch'],
  ['cherry-branch', '15_cherry_branch'], ['kiwi-cluster', '16_kiwi_cluster'], ['pears', '17_pear_fruit'], ['trellis-posts', '18_orchard_trellis_posts'],
  ['drip-sapling', '19_drip_line_sapling'], ['saplings-grow-bags', '20_young_saplings_in_grow_bags'], ['weed-mats', '21_weed_control_mats'],
  ['field-demonstration', '22_farmer_pruning_demonstration'], ['orchard-rows', '23_modern_orchard_rows'],
].map(([id, file]) => ({ id: id!, file: `${file}.jpg` }));
