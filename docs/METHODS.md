# Methods

Version 0.2, 28 November 2026. How the lists on Conscious Consuming are made and checked. The arithmetic of a
score is in the guide [How scores are calculated](https://valuescommons.org/app/#guide/how-scores-work) and in the
engine module of the [Open Values Standard](../standard/); this document covers everything before that arithmetic,
and what is known about how often it is right. These figures describe the November review. See the [repository overview](../README.md) for the December counts.

## 1. What a list is

A list answers one decision a person makes: which bank to use, which yogurt to buy, which browser to install. The
decisions come from one map of everyday life, `content/taxonomy.json`, which named 1,069 decisions in 16 areas on
17 November 2026. A decision gets a list when its options can be found and at least one of its measures can be
sourced for most of them. The rest stay on the map, open, so the gaps show: on the version date 181 decisions had a
list.

## 2. How the options are found

Each list says where its options came from. There are three ways.

- **Open product databases.** 83 food and drink lists come from Open Food Facts and 14 personal care lists from Open
  Beauty Facts, both kept by volunteers under the Open Database License. A list holds the products most often
  scanned in its category, as the database records them.
- **Public registers.** Where a government or standards body keeps a list of everything of a kind, the options are
  what the register lists: heat pumps from the ENERGY STAR register, trade unions from the UK Certification
  Officer's list. The town lookups also come from registers: bank offices (FDIC), credit union branches (NCUA),
  community development lenders (the Treasury's CDFI Fund), health center sites (HRSA) and public libraries (the
  Institute of Museum and Library Services).
- **Researched lists.** Where no register or database exists, the options are gathered from published market
  sources. These lists are a selection, not a census: for some decisions (pet insurance, work boots, newspapers,
  booking sites, SIM plans) no neutral list of every option was found.

## 3. What is measured

Each list has measures, such as low sugar, fossil fuel financing or repairability, and each measure has a written
scale from 0 to 100. Every measure carries one of three tiers, and the app shows the tier next to the fact:

- **measured**: a figure from open data, such as a Nutri-Score grade, a price or a register's energy rating
  (431 measures);
- **certified**: a third-party certification, such as Fairtrade or B Corp (138);
- **assessed**: a judgement from published sources, such as a bank's record on fossil fuel lending, shown as a band
  rather than a two-digit number (327).

A missing fact carries no score. The absence of a certification label counts as zero on the certification scale. How missing facts, weights and dealbreakers enter the
score is in the guide named above.

## 4. Top marks and thin evidence

A top mark is the highest sourced score on one measure in one list. It is given only where the list has 8 or more
entries and at least 90% of them have a sourced score on that measure. On the version date 470 measures had a top
mark and 426 were withheld for thin evidence; the [awards page](../awards/) lists both.

## 5. Sources

Every scored fact links the page it rests on, and each release fails if one does not
(`research/source_promise_audit.js`). A source counts as independent only when someone other than the maker
published it: a company's own website is shown and linked but not counted, and pages from one publisher count once.
By that rule, on the version date 961 of 41,889 entries rested on more than one independent source, about one in
44. Each entry's page says how many independent sources stand behind it.

A note is the list's reading of its source. A note can also carry the passage it rests on, copied exactly from the
cited page and found by a program on a saved copy of that page; the entry's page then shows the source's words
first and the list's reading after. The banking and electricity supplier lists were the first, on 28 November
2026: 43 of 103 banking notes and 33 of 56 electricity notes carry a passage, 11 banking notes are counts built
from the CFPB complaint database. The [76 quotation records](../research/quoted/2026-11-28/checks.json) contain the quoted text, source URL, check date and page hash.

## 6. Refreshing

Each source has a review date, and the site marks sources past it as due for a fresh check. Each register has a
refresh script (`npm run refresh:...`) and a check that compares the files with the publisher's own file date.

The food lists were read from Open Food Facts in two batches, in July and October 2026. The October batch read the
database's search service, whose copy was behind the product records on the day: in every one of the 14 October
facts found out of date in the accuracy check, the product had not been edited since before the pull, and two of
them are nutrient figures that contributors type in, which no change of grading rules would alter. All 3 July
facts found out of date were edited after the pull. The detailed test records remain outside this export.
The fix, still to do, is to read each product's own record after a search, or the database's daily export.

## 7. Accuracy

The first accuracy check, on 28 November 2026, drew 200 food facts and 200 other facts at random and checked each
against its source. Of the food facts, none was wrong and 8.6% no longer matched a source that had changed since.
Of the other facts that could be checked, 1 in 167 was wrong and 44% were stated in full by the page they cite; most
of the rest combine a sourced fact with the list's own evaluation in one note, or carry a detail from a second page.
The complete sample and individual verdicts remain outside this export. The check is to be
repeated after each food refresh.

## 8. Known limits

- **Food-heavy.** 83 of 181 lists are food and drink, from one volunteer database. An error there is an error here.
- **Regions.** A reader can choose global, US, UK or EU. Town-level answers exist for US bank and credit union
  offices, community development lenders, health center sites and public libraries only.
- **One source per entry, mostly.** Most entries rest on one independent source; read it before leaning on a score.
- **Selection.** Researched lists are a selection, and the selection is the project's.
- **Ownership.** Lists name brands, not the companies that own them. A test on 28 November 2026 looked for each
  brand's parent company in open records (Wikidata and the Global LEI index) and found one for 19% of 703 brands on
  researched lists and 11% of 200 food and personal care brands. In a sample of 30 of those parents, about one in
  four was wrong: a shareholder, a former owner, or a different company with the same name. So ownership is not
  yet shown. The underlying ownership review remains outside this export.

## 9. How the lists are researched

For lists outside a database or register, software searches for sources, drafts individual notes and proposes scores using each list’s written scale. Automated checks look for a source and a note for each scored fact and compare page totals with the data. Software also performed both readings in section 7. No person had reviewed those verdicts at the time of this report.

## 10. Corrections

Every page ends with a way to say something is wrong. Food and personal care facts can also be corrected at Open
Food Facts or Open Beauty Facts, where the correction reaches everyone who uses them. The individual correction notes from the accuracy check remain outside this export.

## Changes

- 0.1, 28 November 2026: first version.
- 0.2, 28 November 2026: notes that carry their source's own words; public libraries among the town lookups.
