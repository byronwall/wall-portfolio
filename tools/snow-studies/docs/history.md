# The photos: Wilson Bentley's snow crystals

Written 2026-12-30. The tool holds 13 photos: No. 872 and Nos. 889 to 900. The best source is Bentley's own paper of 1902, which we read as a scan ([Smithsonian copy][p1902]).

## The 13 photos

All 13 are from one paper and one month.

| No. | Plate | Storm | Bentley's note |
| --- | --- | --- | --- |
| 872 | XVII | 8 February 1902 | Many forms like Nos. 872 and 873 fell for a short time |
| 889 to 896 | XIX | 10 February 1902, the west edge of the same storm | He ranked the symmetry of No. 890 with the finest of any winter |
| 897 to 900 | XIX | 13 February 1902 | Solid plates, the type of cold weather. No. 900 is "a charming example" |

- Paper: W. A. Bentley, "Studies among the snow crystals during the winter of 1901-2, with additional data collected during previous winters", *Monthly Weather Review* 30(13), Annual Summary for 1902, pages 607 to 616, with 22 half-tone plates. It is dated Jericho, Vermont, 10 June 1902. The Smithsonian lists its printing as 1903.
- He took over 200 photos that winter, more than in any winter before. The plates show the crystals at about 20 times their size.
- The storm of 7 and 8 February gave Nos. 857 to 887, the most he had ever taken from one storm.
- Files: [the plate][c1] and [No. 872][c2] on Wikimedia Commons, both from the NOAA Photo Library. Both are in the public domain in the United States. The present copy of the plate was marked "retouched" by the person who uploaded it in 2010, so its blacks are not only Bentley's.
- Commons gives 31 December 1902 as the date of No. 872. The paper puts it in the storm of 8 February.

**Is the tool right?** `src/main.tsx` says "Nos. 889 to 900 are from a plate of 1902". That is correct. It says nothing about No. 872. Better credit:

> Photographed in Jericho, Vermont, in February 1902. Nos. 889 to 900 are Plate XIX of Bentley's paper of that year, and No. 872 is from Plate XVII. Copies from Wikimedia Commons, cut round and turned to match.

## Who he was

- Born 9 February 1865 in Jericho, Vermont. A farmer. His mother taught him at home until he was 14, and gave him the use of a small microscope at 15 ([Blanchard 1970][blanchard]).
- He first drew the crystals, hundreds of them, and was not satisfied. The family bought a bellows camera and a microscope objective.
- On **15 January 1885** he made his first photo of a snow crystal through the microscope. He was **19**. Many pages say 20, but his birthday was in February. Blanchard calls it the first ever taken.
- He first published in May 1898, with George Perkins, in *Appleton's Popular Science Monthly* ([text][ps1898]).
- In the 1902 paper he argued that the shape of a crystal depends on the temperature of its air, and that a change of shape records a change of air. Nakaya took up that idea 30 years later.
- His last photo was No. 5,381, on 1 March 1931, with the same camera ([Blanchard][blanchard]).
- The book *Snow Crystals*, by Bentley and W. J. Humphreys (McGraw-Hill, November 1931), shows nearly 2,500 photos, about 100 of them of frost and dew. Our photos were printed 29 years before it.
- He died of pneumonia on 23 December 1931, aged 66.

## How he made a photo

He worked in an unheated room. He caught the snow on a black tray, picked a crystal, and moved it to a cold glass slide. Light from the sky came **through** the ice into the microscope and camera. An exposure took about 8 to 100 seconds. The ice did not need to melt to be lost: it also went to vapor.

Light through clear ice on a bright sky gives a gray crystal on a bright ground. So he made a second negative, and **scraped the emulsion away around the crystal** with a fine blade. Where the negative is clear, the print is black. He describes this himself in *Popular Mechanics* in [1922][pm1922], and says to leave the original negative alone. Difficult outlines could take four hours ([Public Domain Review][pdr]).

What this means for how we draw:

- The black is not the night sky. It is cut by hand. The edge of each crystal is a knife line, so it is sharper than ice is.
- The gray inside is light bent by ridges, steps and trapped air, seen from below. A light from below on a black ground is a fair copy of his print. It is not how snow looks in the hand.
- Our match to his photos compares outlines. The outline is the part that he cut.

## "No two alike"

- 1898, with Perkins: it is almost impossible to find two that match in their inner figures.
- **1902**, in the paper that holds our plates: his collection is "somewhat over 1000, no two of which are alike". This is his own printed claim, and it is about his collection.
- December 1904, in a letter to the Smithsonian: over 1,100, no two alike ([Smithsonian][si], search extract). He gave it 500 prints.
- 1925: "Every crystal was a masterpiece of design and no one design was ever repeated." He says this in an interview by Mary B. Mullett, "The Snowflake Man", *The American Magazine*, February 1925 ([text][mullett]). Many pages quote it with no source, or as "a 1925 report".

In 1902 he also wrote that some crystals closely resembled ones from earlier winters. That is a fair and careful statement, and it is less known.

## The critics, and the truth about retouching

- In 1893 the Berlin meteorologist **Gustav Hellmann** published *Schneekrystalle*, with photos through the microscope by **Richard Neuhauss**. Their crystals were often uneven. Hellmann valued that: he held that older drawings were too stiff and perfect ([Leslie][leslie], who cites Hellmann's pages 9 to 24).
- Hellmann later said that Bentley had "mutilated the outlines" (quoted by [Mental Floss][mf], from *New Scientist*). We did not find the first printing, or its date.
- Neuhauss also objected to the changes. We saw this only in a search extract of Daston and Galison, *Objectivity* (2007).
- Bentley cited Hellmann's book in the 1902 paper, with respect.

A fair summary:

1. **He did cut the background.** He said so in print.
2. **There is no proof that he improved the crystals.** There is also no proof that the blade never touched an edge.
3. **He did choose.** In 1902 he wrote that his old habit of seeking the beautiful was hard to overcome, and that his record shows broken and uneven crystals too little. This is the larger bias, and he named it himself.
4. A Weather Bureau colleague, Frank Hartwell, recalled in 1958 that Bentley was proud never to have retouched with a pencil ([NOAA][hartwell], search extract). That can be true together with point 1: he cut around the ice and did not draw on it.

Short version for the tool:

> The black is his own work. He cut the background out of a copy of each negative with a knife. Critics said that he made the snow too perfect. He said that he looked for the beautiful ones.

## Wrong or loose claims

| Claim | Where | Correction |
| --- | --- | --- |
| "Nos. 889 to 900 are from a plate of 1902" | `src/main.tsx` | Correct. Add No. 872, the month and the plate number |
| "Every ring of a crystal is a moment of its fall" | `README.md` | True of the growing tips. Gaps can fill later, so a ring can hold ice from two moments. See `docs/science.md` |
| "13 photos ... each with the nearest crystal that a search grew" | `README.md` | Correct. Note that Bentley cut the outlines |
| First photo at age 20 | Many web pages | 19 |

## Not verified

- The first printing of Hellmann's charge, and of Bentley's often quoted reply on "a true scientist". Pages disagree on the reply's source, so do not use it.
- Bentley's paper of 1918 on methods of reproduction. The NOAA library did not answer.
- The table of dates in the 1902 scan is hard to read. The dates above come from the text and agree with what the table shows. The date of Nos. 889 to 896 comes from both: the text says that the forms of the 9th were poor, and the table shows 10 February.

[p1902]: https://siarchives.si.edu/sites/default/files/pdfs/WAB_Snow_1902.pdf
[c1]: https://commons.wikimedia.org/wiki/File:SnowflakesWilsonBentley.jpg
[c2]: https://commons.wikimedia.org/wiki/File:Bentley_Snowflake_872.jpg
[blanchard]: https://www.uvm.edu/~mjk/013%20Intro%20to%20Wildlife%20Tracking/Snowflake%20Bentley.pdf
[ps1898]: https://en.wikisource.org/wiki/Popular_Science_Monthly/Volume_53/May_1898/A_Study_of_Snow_Crystals
[pm1922]: https://blue-oleander-mcgr.squarespace.com/photographingsnowflakes
[pdr]: https://publicdomainreview.org/2011/02/14/the-snowflake-man-of-vermont/
[mullett]: https://snowflakebentley.com/mary-mullet-article
[si]: https://siarchives.si.edu/collections/siris_sic_12884
[leslie]: https://www.radicalphilosophyarchive.com/issue-files/rp152_article2_fluxflurry_leslie.pdf
[mf]: https://www.mentalfloss.com/article/89924/wilson-bentley-man-who-photographed-snowflakes
[hartwell]: https://www.history.noaa.gov/stories_tales/snowflakeman.html
