#!/usr/bin/env node
const fs = require('fs');
const fetch = require('node-fetch');
const { parseString } = require('xml2js');

const jsonFilePath = "./data/meps.json";
const mepsJson = JSON.parse(fs.readFileSync(jsonFilePath, 'utf8'));

async function updateMEPsWithLang(url, langCode = 'XX') {
  let processed = 0;
  try {
    const xmlData = await fetchXml(url);
    const mepsXml = await parseXml(xmlData);

  mepsJson.forEach(mepJson => {
      if (mepsXml.has(mepJson.epid)) {
        mepJson.constituency.lang = langCode;
        processed ++;
      }
    });


  } catch (error) {
    // The EP CDN answers 403 (HTML) to requests without a User-Agent, which
    // node-fetch sends; parsing that page is what produced the old
    // "Unexpected close tag" noise.
    console.error('[addLang] ' + error.message);
    return 0;
  }
  return processed;
}

// Helper function to fetch XML
async function fetchXml(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}

// Helper function to parse XML
function parseXml(xmlData) {
  return new Promise((resolve, reject) => {
    parseString(xmlData, (err, result) => {
      if (err) return reject(err);
      
      const idSet = new Set();
      
      if (!result?.meps?.mep) {
        return resolve(idSet);
      }
      
      result.meps.mep.forEach(mep => {
        if (mep.id?.[0]) {
          idSet.add(+mep.id[0]);
        }
      });
      
      resolve(idSet);
    });
  });
}

const main = module.exports = async function main(fn) {
  let processed = 0;
	if (typeof fn !== "function") fn = function(err){ if (err) throw err; }; // callback substitute

 processed += await updateMEPsWithLang('https://www.europarl.europa.eu/meps/en/download/advanced/xml?name=&euPoliticalGroupBodyRefNum=&countryCode=BE&constituency=Coll%C3%A8ge+%C3%A9lectoral+fran%C3%A7ais&bodyType=ALL', 'fr');
 processed += await updateMEPsWithLang('https://www.europarl.europa.eu/meps/en/download/advanced/xml?name=&euPoliticalGroupBodyRefNum=&countryCode=BE&constituency=Nederlands+kiescollege&bodyType=ALL', 'nl');

 processed += await updateMEPsWithLang('https://www.europarl.europa.eu/meps/en/download/advanced/xml?name=&euPoliticalGroupBodyRefNum=&countryCode=BE&constituency=Coll%C3%A8ge+%C3%A9lectoral+germanophone&bodyType=ALL', 'fr'); //German -> French

    console.log(`[addLang] tagged ${processed} MEPs with a language`);
    if (!processed) {
      console.error('[addLang] nothing tagged, data/meps.json left unchanged');
      return fn(null, 0);
    }
    fs.writeFileSync(jsonFilePath, JSON.stringify(mepsJson, null, "\t"));
    console.log(`Successfully updated ${jsonFilePath}`);
		fn(null, processed);

};

if (require.main === module) main();

