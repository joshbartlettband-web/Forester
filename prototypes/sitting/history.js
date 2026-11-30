/* Remarkable Nebraska stories, from deep time to now: the found stories of the generated Survey.
   Each is a real event, checked against the sources listed (docs/nebraska-stories.md has the notes).
   The quote is a teller passing it on in the game's voice, never words put in a real person's mouth.
   Where sources disagree, the quote stays on the side they agree on.
   Native nations' histories are held back until they can be told with consultation (see the doc).
   Fields: id, title, quote, theme, place, era, year, event, fact, src */
(function (root) {
'use strict';
const H = (id, title, quote, theme, place, era, year, event, fact, src) => ({ id, title, quote, theme, place, era, year, event, fact, src });
const HISTORY = [
  // deep time
  H('h-ashfall', 'The rhinos that stood in the ash', 'The little horses went first. The rhinos stood around the water hole for weeks, breathing it.', 'Animals', 'ashfall', 'Deep time', '12 million years ago', 'Spare',
    'About 12 million years ago, ash from a supereruption in what is now Idaho buried a water hole near Orchard. Rhinos, horses and camels died there over weeks. Mike Voorhies found a baby rhino skull eroding out of a ravine in 1971.', 'University of Nebraska State Museum, Ashfall Fossil Beds'),
  H('h-corkscrew', 'The devil’s corkscrews', 'Spirals in the rock, taller than a man. The professor swore they were plants. They were beaver houses.', 'Strange', 'agate', 'Deep time', '20 million years ago', 'Find',
    'The Daemonelix spirals at Agate were named in 1892 by Erwin Barbour, who thought they were fossil plants. Beaver skeletons (Palaeocastor) found inside, and tooth marks on the walls, showed they were burrows.', 'National Park Service, Agate Fossil Beds'),
  H('h-archie', 'The mammoth under the chicken yard', 'The chickens were scratching a hill down and there it was. Fourteen feet at the shoulder, or near it.', 'Animals', 'platte', 'Deep time', 'found 1921–22', 'Find',
    'The Columbian mammoth called Archie was found on a Lincoln County farm in the early 1920s and is mounted in Elephant Hall at the State Museum in Lincoln. The mammoth is Nebraska’s state fossil (1967).', 'University of Nebraska State Museum'),
  // trail years
  H('h-winterquarters', 'The winter on the bluff above the river', 'Half the graves are children. They buried them faster than they could carve the names.', 'Kin', 'omaha', 'Trail years', '1846–48', 'Risk',
    'Latter-day Saint emigrants wintered at Winter Quarters, now Omaha’s Florence neighborhood, in 1846–47 with the Omaha nation’s permission. Hundreds died of scurvy, malaria and measles; about half of those buried were children.', 'History Nebraska; National Park Service'),
  H('h-hiramscott', 'The man the bluff is named for', 'His friends left him sick up the river. Next summer they found his bones at the bluff, sixty miles on.', 'Leaving', 'scottsbluff', 'Trail years', '1828', 'Risk',
    'Fur trader Hiram Scott died in 1828. The story told ever since is that his companions left him ill far upstream and his bones were found the next year near the bluffs that carry his name. The Park Service says the details can’t be proven.', 'National Park Service, Scotts Bluff'),
  H('h-lonetree', 'The tree you could see for twenty miles', 'Everybody camped under it and carved their names. That’s what killed it, they say.', 'Leaving', 'platte', 'Trail years', 'fell 1865', 'Chain',
    'The Lone Tree, a cottonwood by the Platte near today’s Central City, was a trail landmark visible for miles. Travelers carved it and camped beneath it; it was dead by 1863 and a storm brought it down in 1865. A granite monument stands there now.', 'History Nebraska marker; Lone Tree Monument'),
  H('h-ruts', 'The ruts don’t heal', 'Wagons cut them a hundred and seventy years ago. The grass still won’t grow in the bottom.', 'Leaving', 'scottsbluff', 'Trail years', '1840s–60s', 'Repeat',
    'Wagon traffic on the Oregon, California and Mormon trails wore ruts into the North Platte valley that can still be walked near Scotts Bluff and Chimney Rock.', 'National Park Service'),
  // sod years
  H('h-arborday', 'A million trees in one day', 'A man said, plant a tree, so everybody did. There wasn’t one on the whole prairie, and then there were.', 'Work', 'nebraskacity', 'Sod years', 'April 10, 1872', 'Chain',
    'J. Sterling Morton of Nebraska City proposed a tree-planting day in January 1872. On the first Arbor Day, April 10, 1872, Nebraskans planted more than a million trees.', 'History Nebraska'),
  H('h-locusts', 'The day the sun went out at noon', 'They came like a snow cloud. They ate the onions out of the ground and the handles off the hoes.', 'Weather', 'sandhills', 'Sod years', 'July 1874', 'Risk',
    'In July 1874 swarms of Rocky Mountain locusts covered Nebraska, darkening the sky for hours and stripping crops. It was the last great swarm of a species now extinct; the last live specimens were collected in 1902.', 'History Nebraska, “Clouds of Grasshoppers in 1874”'),
  H('h-blizzard', 'The teacher and the thirteen', 'The roof blew off the schoolhouse. She walked them all to a farmhouse through it, and every one lived.', 'Weather', 'loup', 'Sod years', 'January 12, 1888', 'Risk',
    'The Schoolchildren’s Blizzard of January 12, 1888 came on a warm afternoon and killed at least 235 people, many of them children walking home. In Valley County, teacher Minnie Freeman, 19, led her pupils to safety; songs were written about her.', 'History Nebraska; U.S. Census Bureau'),
  H('h-rainmakers', 'Paying the rainmaker', 'He set up behind a curtain in a shed and said not to look. Then the town argued for a year over whether to pay him.', 'Weather', 'mainstreet', 'Sod years', '1890s', 'Risk',
    'In the droughts of the early 1890s, towns hired rainmakers who fired explosives or released “chemicals” into the sky. In 1893 one, William Swisher, went to court in Lancaster County to collect his fee and was awarded fifty dollars.', 'History Nebraska, “Making Rain”'),
  H('h-airship', 'The light called an airship', 'A light over Hastings, then a dark shape behind it. Some of it was box kites. Not all of it.', 'Strange', 'mainstreet', 'Sod years', '1897', 'Find',
    'In early 1897 Nebraskans reported a mysterious lighted “airship” at night, Hastings among the first. Editors invented some sightings and pranksters flew kites with lanterns; the wave moved east and faded by June.', 'History Nebraska, “Look Up in the Air”'),
  H('h-showtown', 'The Fourth of July that became a show', 'He wanted a roping and a buffalo run for the Fourth. A year later he was taking it on the road.', 'Work', 'northplatte', 'Sod years', 'July 4, 1882', 'Chain',
    'William F. “Buffalo Bill” Cody organized North Platte’s Old Glory Blowout on July 4, 1882. It grew into his Wild West show, which opened in Omaha in May 1883. He built his house, Scout’s Rest, in North Platte in 1886.', 'History Nebraska; Buffalo Bill Ranch State Historical Park'),
  // planting years
  H('h-forest', 'The forest somebody wanted', 'A botany professor looked at the Sandhills and said, trees. Everybody laughed. You can get lost in it now.', 'Work', 'halsey', 'Planting years', '1902', 'Repeat',
    'Charles Bessey, a University of Nebraska botanist, pushed for a forest in the treeless Sandhills. The Dismal River Forest Reserve and its nursery at Halsey were set aside in 1902, and about 25,000 acres were planted by hand.', 'History Nebraska; USDA Forest Service'),
  H('h-dewitty', 'A town of their own in the Sandhills', 'Twenty-four families, fourteen thousand acres. They built a church and a school and played baseball against everybody.', 'Kin', 'sandhills', 'Planting years', '1904–1936', 'Chain',
    'DeWitty, northwest of Brownlee in Cherry County, was the largest and longest-lasting Black homestead settlement in Nebraska. By 1910 two dozen families had claimed about 14,000 acres under the Kinkaid Act. A marker now stands in Valentine.', 'National Park Service; History Nebraska'),
  H('h-kinkaid', 'A whole section, if you stay', 'Six hundred and forty acres if you lived on it five years. Most of them found out what six hundred and forty acres of sand is.', 'Work', 'sandhills', 'Planting years', '1904', 'Spare',
    'The Kinkaid Act of 1904 let homesteaders in western Nebraska claim 640 acres, four times the 1862 allowance, because the Sandhills couldn’t support a family on less.', 'National Park Service; History Nebraska'),
  H('h-easter', 'The Easter tornado', 'Sunday evening, nobody warned anybody. It took a quarter mile of the city and went on to Iowa.', 'Weather', 'omaha', 'Planting years', 'March 23, 1913', 'Risk',
    'On Easter Sunday, March 23, 1913, a tornado cut across western and northern Omaha around 6 p.m. with no warning, killing 103 people by the official count. It remains the deadliest tornado in Nebraska history.', 'National Weather Service; History Nebraska'),
  H('h-sugar', 'Thinning beets in the valley', 'They came up from Mexico for the beets and some of them stayed. My great-grandmother’s hoe is still in the garage.', 'Work', 'scottsbluff', 'Planting years', 'from 1910', 'Repeat',
    'Great Western Sugar opened a beet refinery at Scottsbluff in 1910. Germans from Russia and then Mexican families did much of the field work, and many Mexican families settled in the valley.', 'History Nebraska, “Nebraska’s Mexican Communities, 1910–1950”'),
  // dust years
  H('h-koolaid', 'The powder that came from a bottle', 'The bottles kept breaking in the mail, so he dried it out. Hastings still has a festival.', 'Work', 'mainstreet', 'Dust years', '1927', 'Find',
    'Edwin Perkins of Hastings turned his liquid drink concentrate into a powder around 1927 because the bottles were heavy and broke in shipping. Kool-Aid is Nebraska’s official soft drink.', 'History Nebraska'),
  H('h-republican', 'The night the gentle river went mad', 'Rain all night in Colorado. By noon the Republican was a mile wide and coming through McCook.', 'Water', 'republican', 'Dust years', 'May 31, 1935', 'Risk',
    'Heavy rain on May 30–31, 1935 sent the Republican River into the greatest flood on its record. About 110 people died, most of them in Nebraska, and the flood led to the dams built in the basin.', 'History Nebraska; National Weather Service'),
  H('h-blacksunday', 'The Sunday it got dark at three', 'You could see it coming like a wall. Mother hung wet sheets in the windows.', 'Weather', 'republican', 'Dust years', 'April 14, 1935', 'Risk',
    'Through the drought of the 1930s, dust storms crossed Nebraska; the worst, on April 14, 1935, was called Black Sunday. In July 1936 Minden reached 118°F, tied for the state record.', 'History Nebraska, “Dust and Snow”; NOAA'),
  H('h-omahastar', 'The paper with the white carnation', 'She sold every ad herself and wore a white carnation every day. Fifty years.', 'Work', 'omaha', 'Dust years', '1938', 'Chain',
    'Mildred Brown co-founded the Omaha Star in North Omaha in 1938 and ran it for the rest of her life. It is among the longest-running Black newspapers founded by a Black woman in the United States.', 'Nebraska Studies; History Nebraska'),
  // war years
  H('h-canteen', 'Every train, for four years', 'Ten minutes while they watered the engine. Popcorn balls, a birthday cake if it was your birthday. Every train.', 'Kin', 'northplatte', 'War years', '1941–1946', 'Chain',
    'From Christmas 1941 to April 1946, volunteers from more than a hundred towns met every troop train that stopped in North Platte, feeding about six million service members during ten-minute stops.', 'National Archives; Smithsonian; History Nebraska'),
  H('h-k9', 'Where the war dogs learned', 'Thousands of dogs out at Fort Rob, and the horse doctors taught them. The prisoners worked the remount.', 'Animals', 'fortrob', 'War years', '1942–1946', 'Repeat',
    'During World War II, Fort Robinson was the Army’s main K-9 training center, staffed by veterinarians from its horse remount depot, and from 1943 also held a camp for German prisoners of war.', 'History Nebraska, Fort Robinson'),
  H('h-kingsley', 'The lake that drowned a valley', 'They finished the dam in ’41 and the valley went under. On a calm day you can see where the road went.', 'Water', 'kingsley', 'War years', '1941', 'Spare',
    'Kingsley Dam on the North Platte was completed in 1941, filling Lake McConaughy, the state’s largest reservoir, for irrigation and power.', 'Central Nebraska Public Power and Irrigation District'),
  // pivot years
  H('h-pivot', 'A sprinkler that walks in circles', 'A man figured out a pipe that walks itself around a field. From a plane the whole state looks like coins.', 'Work', 'columbus', 'Pivot years', '1950s', 'Repeat',
    'Frank Zybach patented center-pivot irrigation in 1952 and licensed it in 1954 to Valley Manufacturing in Nebraska. Center pivots now draw the green circles across the state.', 'Nebraska Hall of Agricultural Achievement; UNL CropWatch'),
  H('h-silos', 'The fenced squares in the wheat', 'A little square of fence and a concrete lid in the middle of a wheat field. Nobody talks about what’s under it.', 'Strange', 'kimball', 'Pivot years', 'from 1962', 'Find',
    'Minuteman missile silos were built across western Nebraska, eastern Wyoming and northern Colorado from 1962. More than eighty launch facilities sit in the Nebraska panhandle, small fenced squares in farm country.', 'U.S. Air Force, 90th Missile Wing; Nebraska Public Media'),
  H('h-i80', 'The last piece of road', 'They put a brass link in the pavement west of Sidney like a golden spike. Five thousand people came to watch a road.', 'Work', 'sidney', 'Pivot years', 'October 1974', 'Chain',
    'Nebraska finished Interstate 80 in October 1974, the first state to complete its mainline interstate, with a ceremony and a brass connector near Sidney.', 'Nebraska Department of Transportation; Nebraska Legislature'),
  H('h-carhenge', 'Stonehenge out of Cadillacs', 'He said he’d build it for his father when the family came back in five years. They came back, and they built it.', 'Kin', 'alliance', 'Pivot years', '1987', 'Spare',
    'Jim Reinders proposed a replica of Stonehenge built from cars at his father’s memorial gathering in 1982. About 35 family members built Carhenge north of Alliance in June 1987 and dedicated it at the summer solstice.', 'History Nebraska; Carhenge'),
  // flood years
  H('h-cranes', 'Most of the cranes in the world', 'Every March, a half million of them on one stretch of river. You hear them before you can see anything.', 'Animals', 'platte', 'Flood years', 'every spring', 'Chain',
    'Each spring roughly 80 percent of the world’s sandhill cranes stop on the central Platte between Grand Island and Kearney, a half million or more at once.', 'Crane Trust; Audubon'),
  H('h-spencer', 'The ice took the dam', 'An ice run came down the Niobrara at four in the morning. Eleven feet of water, and the bridges went one by one.', 'Water', 'niobrara', 'Flood years', 'March 14, 2019', 'Risk',
    'After the March 2019 bomb cyclone, an ice run destroyed the Spencer Dam on the Niobrara before dawn on March 14. A wall of water and ice took out bridges downstream, part of the state’s worst flooding on record.', 'National Weather Service; Association of State Dam Safety Officials'),
  H('h-yazidi', 'The cemetery in Malcolm', 'They came from Sinjar after 2014. The first thing they bought together was a place to bury people. That’s how you know you’re staying.', 'Kin', 'capitol', 'Flood years', 'from 2014', 'Spare',
    'Lincoln has the largest Yazidi community in the United States, several thousand people, many of whom arrived after the 2014 attacks on Sinjar. The community established its own cemetery near Malcolm.', 'Nebraska Public Media; History Nebraska, “What We Carried”'),
];
/* held for consultation: Native nations' histories (see docs/nebraska-stories.md). Listed so they aren't forgotten. */
const HELD = ['Standing Bear’s trial in Omaha, 1879', 'The Ponca removal of 1877', 'The Pawnee villages on the Loup and Platte', 'The Northern Cheyenne breakout at Fort Robinson, 1879',
  'The Hudson-Meng bison bonebed', 'The Omaha nation and Winter Quarters', 'Lone Tree as a Pawnee landmark'];
root.HISTORY = HISTORY; root.HISTORY_HELD = HELD;
})(typeof window !== 'undefined' ? window : globalThis);
