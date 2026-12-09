/* Pustakālaya: web edition. Service worker (offline reading).
 *
 * Written into the site root by tools/site_hooks.py after every `mkdocs build`; the version below is a hash
 * of the built site, so each deploy installs a new worker and replaces the old caches.
 *
 *   pages (.html)                      the copy cached since this deploy first (the caches are per deploy, so it
 *                                      is current); otherwise network first, cached copy when offline or slow
 *   search index                       cache first (per deploy); fetched only when the reader first searches.
 *                                      A page of a book gets that book's index (<book>/search.json), the
 *                                      shelf and the other pages the titles of the whole library
 *   images, styles, scripts, fonts     cache first
 *   Google Fonts, MathJax (CDN)        kept after first use, so fonts and mathematics work offline
 *   volumes kept for offline reading   the "bjp-offline" cache, filled by assets/app.js; kept across deploys
 *   videos (.mp4, .webm, ...)          from the kept volume when there is one (answering range requests, which players make),
 *                                      otherwise straight from the network
 *   linked books (assets/remote.js)    the text of a chapter from the source's API: network first; the copy kept for
 *                                      offline reading ("pk-remote-kept", kept across deploys) or read lately when
 *                                      offline or slow. Their pictures: the kept copy first, otherwise the network
 */
"use strict";

var VERSION = "a957df0b3620";
var SHELL = ["index.html", "books.html", "about.html", "install.html", "publish.html", "offline.html", "sitemap.xml", "manifest.webmanifest", "library.json", "lists/arts-language-literature.html", "lists/philosophy-contemplative.html", "lists/sciences-of-india.html", "lists/society-polity-economy.html", "lists/start-here.html", "lists/women-writers.html", "subjects/agriculture.html", "subjects/algebra-geometry.html", "subjects/anthropology.html", "subjects/architecture.html", "subjects/arts.html", "subjects/astronomy.html", "subjects/biography.html", "subjects/chemistry.html", "subjects/childrens-books.html", "subjects/crafts.html", "subjects/earth-environment.html", "subjects/economics.html", "subjects/education.html", "subjects/engineering.html", "subjects/epics.html", "subjects/geography.html", "subjects/history-of-education.html", "subjects/history-of-science.html", "subjects/history.html", "subjects/iks-arts.html", "subjects/iks-ayurveda.html", "subjects/iks-darsana.html", "subjects/iks-ganita.html", "subjects/iks-itihasa.html", "subjects/iks-kavya.html", "subjects/iks-mind.html", "subjects/iks-polity.html", "subjects/iks-sabda.html", "subjects/iks-science.html", "subjects/iks-traditions.html", "subjects/iks-veda.html", "subjects/iks-yoga.html", "subjects/iks.html", "subjects/index.html", "subjects/indian-history.html", "subjects/indian-languages.html", "subjects/language-literature.html", "subjects/languages.html", "subjects/law-polity.html", "subjects/literature.html", "subjects/mathematics.html", "subjects/medicine.html", "subjects/metallurgy.html", "subjects/military-history.html", "subjects/music-performance.html", "subjects/philosophy-religion.html", "subjects/philosophy.html", "subjects/poetry.html", "subjects/psychology.html", "subjects/religion.html", "subjects/sacred-texts.html", "subjects/sanskrit.html", "subjects/science.html", "subjects/social-sciences.html", "subjects/society-culture.html", "subjects/trade.html", "subjects/traditional-medicine.html", "subjects/visual-arts.html", "subjects/yoga.html", "assets/app.css", "assets/app.js", "assets/extra.css", "assets/icons/apple-touch-icon.png", "assets/icons/favicon-32.png", "assets/icons/favicon.svg", "assets/icons/icon-192.png", "assets/icons/icon-512.png", "assets/icons/logo.svg", "assets/icons/maskable-512.png", "assets/images/favicon.png", "assets/javascripts/bundle.d7400e89.min.js", "assets/javascripts/workers/search.2c215733.min.js", "assets/library-data.js", "assets/mathjax.js", "assets/quiz.css", "assets/quiz.js", "assets/reader.css", "assets/reader.js", "assets/remote.css", "assets/remote.js", "assets/scans.css", "assets/scans.js", "assets/slides-deck.js", "assets/slides.css", "assets/slides.js", "assets/speak.css", "assets/speak.js", "assets/stylesheets/main.ec1eaa64.min.css", "assets/stylesheets/palette.ab4e12ef.min.css", "assets/theme.css", "assets/vendor/fonts/noto-serif-devanagari-400.woff2", "assets/vendor/fonts/noto-serif-devanagari-700.woff2", "assets/vendor/fonts/noto-serif-devanagari.OFL.txt", "assets/viz-kit.js", "assets/viz.css", "assets/viz.js"];
var BOOKS = ["rare-books/inscriptions-cave-temples-western-india-burgess", "rare-books/outlines-indian-philosophy-srinivasa-iyengar", "rare-books/political-history-ancient-india-raychaudhuri", "rare-books/omens-superstitions-southern-india-thurston", "rare-books/classical-dictionary-hindu-mythology-dowson", "rare-books/ancient-medieval-architecture-india-havell", "rare-texts/bhagavad-gita-sankara-mahadeva-sastri-text", "rare-texts/indian-eastern-architecture-fergusson-text", "rare-books/catalogue-indian-medicinal-plants-fleming", "rare-books/students-english-sanskrit-dictionary-apte", "rare-books/panchadasi-handbook-hindu-pantheism-dhole", "rare-books/agastya-in-the-tamil-land-sivaraja-pillai", "rare-books/history-civilization-ancient-india-dutt-1", "rare-books/history-civilization-ancient-india-dutt-2", "rare-books/basis-artistic-industrial-revival-havell", "rare-texts/ancient-india-krishnaswami-aiyangar-text", "rare-books/historical-view-hindu-astronomy-bentley", "rare-books/local-government-ancient-india-mookerji", "rare-books/indian-medicinal-plants-kirtikar-basu-1", "rare-books/mythology-of-all-races-6-indian-iranian", "rare-books/indian-nights-entertainment-swynnerton", "rare-books/some-contributions-south-india-culture", "rare-books/historical-inscriptions-southern-india", "rare-books/history-mediaeval-hindu-india-vaidya-1", "rare-books/indian-eastern-architecture-fergusson", "rare-books/bhagavad-gita-sankara-mahadeva-sastri", "rare-books/prolegomena-buddhist-philosophy-barua", "rare-books/early-history-vaishnavism-south-india", "rare-books/folklore-southern-india-natesa-sastri", "rare-books/arts-crafts-india-ceylon-coomaraswamy", "rare-books/invasion-of-india-alexander-mccrindle", "rare-books/history-hindu-mathematics-datta-singh", "rare-books/malayalam-english-dictionary-gundert", "rare-books/music-instruments-southern-india-day", "rare-books/cave-temples-india-fergusson-burgess", "rare-books/life-ancient-india-srinivasa-iyengar", "rare-books/dictionary-kashmiri-proverbs-knowles", "rare-texts/antiquity-hindoo-medicine-royle-text", "classics/history-sanskrit-literature-macdonell", "classics-in-translation/vikram-and-the-vampire", "rare-books/ancient-india-krishnaswami-aiyangar", "rare-books/ancient-indian-historical-tradition", "rare-books/life-stories-parsvanatha-bloomfield", "rare-books/brahmanism-hinduism-monier-williams", "rare-books/evolution-indian-polity-shamasastry", "rare-books/peep-early-history-india-bhandarkar", "rare-books/lectures-ancient-indian-numismatics", "rare-books/megasthenes-ancient-india-mccrindle", "rare-books/forgotten-empire-vijayanagar-sewell", "rare-texts/buddhist-mahayana-texts-cowell-text", "classics/history-indian-philosophy-dasgupta-1", "rare-books/record-of-buddhist-religion-itsing", "rare-books/literary-history-sanskrit-buddhism", "rare-books/nationalism-hindu-culture-mookerji", "rare-books/principles-indian-silpasastra-bose", "rare-books/south-indian-images-krishna-sastri", "rare-books/dictionary-mahratta-language-carey", "rare-texts/sarva-darsana-samgraha-cowell-text", "rare-texts/satapatha-brahmana-eggeling-5-text", "rare-texts/mediaeval-school-indian-logic-text", "classics-in-translation/yoga_sutras_johnston", "classics-in-translation/jataka_birth_stories", "rare-books/kittel-kannada-english-dictionary", "rare-books/select-specimens-theatre-hindus-1", "rare-books/select-specimens-theatre-hindus-2", "rare-books/early-history-india-vincent-smith", "rare-books/rites-of-the-twice-born-stevenson", "rare-texts/ranade-upanisadic-philosophy-text", "rare-texts/hindu-music-sourindro-tagore-text", "classics-in-translation/mahabharata_ganguli", "rare-books/kalpa-sutra-nava-tatva-stevenson", "rare-books/hindu-achievements-exact-science", "rare-books/on-the-indian-sect-of-the-jainas", "rare-books/hindu-feasts-fasts-natesa-sastri", "rare-books/romantic-tales-panjab-swynnerton", "rare-books/folklore-konkan-jackson-enthoven", "rare-books/indian-operation-couching-elliot", "rare-books/inscriptions-of-asoka-cunningham", "rare-texts/yoga-system-patanjali-woods-text", "rare-books/antiquity-hindoo-medicine-royle", "rare-books/yoga-upanishads-mahadeva-sastri", "rare-books/chaitanya-life-teachings-sarkar", "rare-books/century-of-indian-epigrams-more", "rare-books/tale-of-the-tulsi-plant-kincaid", "rare-books/early-history-dekkan-bhandarkar", "rare-books/ancient-india-ptolemy-mccrindle", "rare-texts/atharvaveda-whitney-lanman-text", "rare-texts/sankhya-philosophy-banerji-text", "rare-texts/sacred-laws-aryas-buhler-1-text", "rare-texts/sikh-religion-macauliffe-1-text", "bhakti-regional/sikh-religion-macauliffe-1", "classics-in-translation/dhammapada_muller", "rare-books/buddhist-mahayana-texts-cowell", "rare-books/medicine-ancient-india-hoernle", "rare-books/rammohun-roy-translation-vedas", "rare-books/indian-calendar-sewell-dikshit", "rare-books/hindoo-tales-ten-princes-jacob", "rare-books/mirror-of-gesture-coomaraswamy", "rare-books/elements-hindu-iconography-1-1", "rare-books/elements-hindu-iconography-1-2", "rare-books/mahabharata-a-criticism-vaidya", "rare-texts/surya-siddhanta-wilkinson-text", "rare-texts/tales-of-the-punjab-steel-text", "rare-texts/dialogues-of-the-buddha-1-text", "rare-texts/nyaya-sutras-vidyabhusana-text", "rare-texts/outlines-of-jainism-jaini-text", "classics-in-translation/shakuntala_ryder", "classics-in-translation/hindu_literature", "rare-books/satapatha-brahmana-eggeling-5", "rare-books/mediaeval-school-indian-logic", "rare-books/sarva-darsana-samgraha-cowell", "rare-books/nalopakhyanam-monier-williams", "rare-books/kamandakiya-nitisara-ganapati", "rare-books/purana-text-kali-age-pargiter", "rare-books/sahyadri-khanda-skanda-purana", "rare-books/dictionary-mixed-telugu-brown", "rare-books/risabha-deva-champat-rai-jain", "rare-books/literary-history-india-frazer", "rare-books/indian-craftsman-coomaraswamy", "rare-books/folk-tales-of-kashmir-knowles", "rare-books/hortus-indicus-malabaricus-10", "rare-books/hortus-indicus-malabaricus-11", "rare-books/hortus-indicus-malabaricus-12", "rare-texts/aitareya-brahmana-haug-1-text", "rare-texts/aitareya-brahmana-haug-2-text", "rare-texts/hymns-rigveda-griffith-1-text", "rare-texts/psalms-of-maratha-saints-text", "rare-texts/architecture-of-manasara-text", "tales-folklore/katha-sarit-sagara-tawney", "tales-folklore/ancient-ballads-toru-dutt", "tales-folklore/indian-fairy-tales-jacobs", "tales-folklore/tales-of-the-punjab-steel", "bhakti-regional/ramayana-tulsidas-growse", "classics/hindi-sahitya-ka-itihas-shukla", "rare-books/ranade-upanisadic-philosophy", "rare-books/indian-architecture-manasara", "rare-books/rajput-painting-coomaraswamy", "rare-books/hindu-music-sourindro-tagore", "rare-books/vedic-concordance-bloomfield", "rare-books/katyayana-patanjali-kielhorn", "rare-books/bakhshali-manuscript-hoernle", "rare-books/romantic-legend-sakya-buddha", "rare-books/inscriptions-sravana-belgola", "rare-books/compass-of-truth-dara-shikoh", "rare-books/mystics-ascetics-saints-oman", "rare-books/deccan-nursery-tales-kincaid", "rare-books/hortus-indicus-malabaricus-1", "rare-books/hortus-indicus-malabaricus-2", "rare-books/hortus-indicus-malabaricus-3", "rare-books/hortus-indicus-malabaricus-4", "rare-books/hortus-indicus-malabaricus-5", "rare-books/hortus-indicus-malabaricus-6", "rare-books/hortus-indicus-malabaricus-7", "rare-books/hortus-indicus-malabaricus-8", "rare-books/hortus-indicus-malabaricus-9", "rare-books/manual-hindu-pantheism-jacob", "rare-texts/sushruta-bhishagratna-1-text", "rare-texts/mahabharata-romesh-dutt-text", "rare-texts/arctic-home-vedas-tilak-text", "rare-texts/bazaar-medicines-waring-text", "rare-texts/sushruta-bhishagratna-2-text", "rare-texts/sushruta-bhishagratna-3-text", "rare-texts/manu-smriti-jha-notes-2-text", "classics-in-translation/song_celestial", "rare-books/yoga-system-patanjali-woods", "rare-books/questions-of-king-milinda-1", "rare-books/questions-of-king-milinda-2", "rare-books/jataka-tales-francis-thomas", "rare-books/study-of-patanjali-dasgupta", "rare-books/indian-song-of-songs-arnold", "rare-books/somanathapur-keshava-temple", "rare-books/indian-painting-percy-brown", "rare-books/sources-vijayanagar-history", "rare-books/satakas-bhartrihari-wortham", "rare-books/santal-folk-tales-bodding-1", "rare-books/santal-folk-tales-bodding-3", "rare-books/ramayana-sundara-kanda-dutt", "rare-texts/vedic-chronology-tilak-text", "rare-texts/myths-hindus-buddhists-text", "rare-texts/positive-sciences-seal-text", "rare-texts/vedanta-sutras-thibaut-text", "classics/aryan-medical-science-gondal", "classics-in-translation/ramayana_dutt", "rare-books/atharvaveda-whitney-lanman", "rare-books/pancavimsa-brahmana-caland", "rare-books/sankhya-philosophy-banerji", "rare-books/materia-medica-hindus-dutt", "rare-books/sacred-laws-aryas-buhler-1", "rare-books/hindu-system-medicine-wise", "rare-books/eclipses-moon-india-sewell", "rare-books/buddhist-india-rhys-davids", "rare-books/markandeya-purana-pargiter", "rare-books/monier-williams-dictionary", "rare-books/buddha-gospel-coomaraswamy", "rare-books/sikh-religion-macauliffe-2", "rare-books/sikh-religion-macauliffe-3", "rare-books/sikh-religion-macauliffe-5", "rare-books/sikh-religion-macauliffe-6", "rare-books/harsa-carita-cowell-thomas", "rare-books/padumawati-jayasi-grierson", "rare-books/indian-architecture-havell", "rare-books/rock-cut-temples-fergusson", "rare-books/epoch-of-the-guptas-thomas", "rare-books/sri-harsha-kanauj-panikkar", "rare-books/bhagavata-purana-burnouf-1", "rare-books/bhagavata-purana-burnouf-2", "rare-books/sangraha-chudamani-govinda", "rare-texts/gaina-sutras-jacobi-1-text", "rare-texts/gaina-sutras-jacobi-2-text", "rare-texts/hindu-chemistry-ray-2-text", "rare-texts/sankhya-karika-davies-text", "rare-texts/cradle-tales-nivedita-text", "tales-folklore/myths-hindus-buddhists", "rare-books/baudhayana-srauta-sutra-2", "rare-books/samanya-vedanta-upanisads", "rare-books/surya-siddhanta-wilkinson", "rare-books/dialogues-of-the-buddha-1", "rare-books/outlines-of-jainism-jaini", "rare-books/nyaya-sutras-vidyabhusana", "rare-books/taittiriya-aranyaka-mitra", "rare-books/grihya-sutras-oldenberg-1", "rare-books/grihya-sutras-oldenberg-2", "rare-books/baudhayana-srauta-sutra-1", "rare-books/dasaratha-jataka-fausboll", "rare-books/kamandakiya-nitisara-dutt", "rare-books/manava-dharmasastra-jolly", "rare-texts/ganita-sara-sangraha-text", "rare-texts/sanskrit-drama-keith-text", "rare-texts/ideals-of-indian-art-text", "tales-folklore/cradle-tales-nivedita", "rare-books/hymns-rigveda-griffith-1", "rare-books/aitareya-brahmana-haug-2", "rare-books/aitareya-brahmana-haug-1", "rare-books/isha-upanishad-aurobindo", "rare-books/sushruta-samhita-jadavji", "rare-books/architecture-of-manasara", "rare-books/psalms-of-maratha-saints", "rare-books/panchatantra-hertel-1908", "rare-books/sanskrit-grammar-whitney", "rare-books/guide-to-taxila-marshall", "rare-books/kanarese-literature-rice", "rare-texts/brihadaranyaka-roer-text", "rare-texts/upanishads-muller-1-text", "rare-texts/upanisads-sankara-4-text", "rare-texts/manu-smriti-jha-1-2-text", "rare-texts/narada-smriti-jolly-text", "rare-texts/manu-smriti-jha-3-1-text", "tales-folklore/folk-tales-of-bengal", "classics/vasavadatta-subandhu-gray", "rare-books/sushruta-bhishagratna-1", "rare-books/mahabharata-romesh-dutt", "rare-books/arthasastra-shamasastry", "rare-books/bazaar-medicines-waring", "rare-books/arctic-home-vedas-tilak", "rare-books/manu-smriti-jha-notes-2", "rare-books/sushruta-bhishagratna-2", "rare-books/sushruta-bhishagratna-3", "rare-books/matsya-purana-dikshitar", "rare-books/sri-rama-chandra-besant", "rare-books/vedic-grammar-macdonell", "rare-books/prakrita-prakasa-cowell", "rare-books/indian-mathematics-kaye", "rare-books/dathavansa-coomaraswamy", "rare-books/malavikagnimitra-tawney", "rare-books/summary-of-the-manasara", "rare-books/visvakarma-coomaraswamy", "rare-books/sakhee-book-attar-singh", "rare-texts/music-of-hindostan-text", "rare-texts/yoga-sara-sangraha-text", "rare-texts/hitopadesa-wilkins-text", "rare-texts/gita-rahasya-tilak-text", "classics/indian-shipping-mookerji", "rare-books/vedic-chronology-tilak", "rare-books/positive-sciences-seal", "rare-books/vedanta-sutras-thibaut", "rare-books/tamil-studies-aiyangar", "rare-books/sakuntala-pischel-1922", "rare-books/vishnu-purana-wilson-5", "rare-books/brahma-alphabet-buhler", "rare-books/milindapanho-trenckner", "rare-books/way-to-nirvana-poussin", "rare-books/life-hiuen-tsiang-beal", "rare-books/grammar-kannada-kittel", "rare-books/bhagavat-geeta-wilkins", "rare-books/kadambari-bana-ridding", "rare-texts/aryabhatiya-clark-text", "rare-texts/alberunis-india-1-text", "rare-texts/manu-smriti-jha-5-text", "tales-folklore/panchatantra-ryder", "bhakti-regional/kabir-granthavali", "bhakti-regional/bhramaragita-sara", "rare-books/arthasamgraha-thibaut", "rare-books/hindu-chemistry-ray-1", "rare-books/hindu-chemistry-ray-2", "rare-books/gaina-sutras-jacobi-1", "rare-books/psalms-of-the-sisters", "rare-books/raja-yoga-vivekananda", "rare-books/gaina-sutras-jacobi-2", "rare-books/hindu-polity-jayaswal", "rare-books/sankhya-karika-davies", "rare-books/hindu-arabic-numerals", "rare-books/ancient-india-rc-dutt", "rare-books/panchatantra-buhler-2", "rare-books/panchatantra-buhler-3", "rare-books/music-of-india-popley", "rare-books/tamil-wisdom-robinson", "rare-texts/yoga-darsana-jha-text", "rare-texts/verses-of-vemana-text", "rare-texts/nighantu-nirukta-text", "bhakti-regional/tiruvacagam-pope", "bhakti-regional/verses-of-vemana", "rare-books/ganita-sara-sangraha", "rare-books/sanskrit-drama-keith", "rare-books/arthasastra-ganapati", "rare-books/ideals-of-indian-art", "rare-books/mudrarakshasa-dhruva", "rare-books/bija-ganita-strachey", "rare-books/yoga-aphorisms-judge", "rare-books/sacred-chank-hornell", "rare-books/buddha-karita-cowell", "tales-folklore/burhi-aair-sadhu", "rare-books/upanisads-sankara-4", "rare-books/upanishads-muller-1", "rare-books/brihadaranyaka-roer", "rare-books/kesava-temple-belur", "rare-books/six-principal-ragas", "rare-books/laws-of-manu-buhler", "rare-books/narada-smriti-jolly", "rare-books/manu-smriti-jha-1-2", "rare-books/manu-smriti-jha-3-1", "rare-books/vishnu-puranam-dutt", "rare-books/bhagavadgita-telang", "rare-books/upanishads-muller-2", "rare-books/asoka-vincent-smith", "rare-books/hindu-pantheon-moor", "rare-texts/songs-of-kabir-text", "rare-texts/ajivikas-barua-text", "tales-folklore/old-deccan-days", "bhakti-regional/songs-of-kabir", "classics/abhijnana-sakuntalam", "classics/bhagavad-gita-besant", "rare-books/yoga-sara-sangraha", "rare-books/brihat-samhita-2-2", "rare-books/gita-rahasya-tilak", "rare-books/algebra-colebrooke", "rare-books/music-of-hindostan", "rare-books/hitopadesa-wilkins", "rare-books/kusumanjali-cowell", "rare-texts/dance-of-siva-text", "rare-texts/word-of-lalla-text", "bhakti-regional/tirukkovaiyar", "rare-books/aryabhatiya-clark", "rare-books/alberunis-india-1", "rare-books/manu-smriti-jha-5", "rare-books/ramayana-schlegel", "rare-books/sragdhara-stotram", "rare-books/srikara-bhashya-1", "rare-books/womens-eyes-ryder", "classics/adhyatma-ramayanam", "classics/jayasi-granthavali", "rare-books/sukraniti-sarkar", "rare-books/rigveda-wilson-4", "rare-books/rigveda-sayana-5", "rare-books/pancasiddhantika", "rare-books/ashtadhyayi-vasu", "rare-books/nighantu-nirukta", "rare-books/yoga-darsana-jha", "rare-books/rigveda-muller-1", "rare-books/aryabhatiya-kern", "rare-books/pag-sam-jon-zang", "rare-books/mahavamsa-geiger", "rare-books/kathakosa-tawney", "rare-books/hindu-art-sarkar", "bhakti-regional/kural-aiyar", "bhakti-regional/tiruvasagam", "rare-books/sangita-darpana", "rare-books/ras-mala-forbes", "rare-books/raghuvamsa-kale", "classics/rigveda-griffith", "classics/little-clay-cart", "classics/bhaminivilasa-sa", "rare-books/ayurvedasutram", "rare-books/naladiyar-pope", "rare-books/ajivikas-barua", "rare-books/asoka-mookerji", "rare-books/dance-of-siva", "rare-books/word-of-lalla", "classics/sadhana-tagore", "classics/ashtadhyayi-sa", "classics/silappatikaram", "classics/kambaramayanam", "classics/bhagavad-gita", "classics/manusmriti-sa", "classics/rtusamhara-sa", "rare-books/orion-tilak", "vol18_rajaniti_dharma", "vol19_vanijya_samudra", "classics/gita-govinda", "classics/yogasutra-sa", "studies/tantra_vidya", "vol09_sangita_natya", "classics/raghuvamsa", "classics/tirukkural", "classics/jnanesvari", "classics/meghaduta", "classics/amarakosa", "classics/nalavenba", "vol04_buddha_jina", "vol22_manas_siksa", "vol17_silpa_karu", "vol15_krsi_jiva", "vol23_jana_jati", "vol24_samanvaya", "vol02_upanisad", "vol13_ayurveda", "vol14_rasayana", "vol03_darsana", "vol07_itihasa", "vol12_jyotisa", "vol21_bhugola", "vol06_tantra", "vol11_ganita", "vol20_yuddha", "vol08_kavya", "vol10_sabda", "vol16_vastu", "vol01_veda", "vol05_yoga"];                           // the books' folders, longest first
var OTHER_SHELVES = ["/rare-darsana/", "/rare-darsana-2/", "/rare-veda/", "/rare-veda-2/", "/rare-epics/", "/rare-dharma/", "/rare-ayurveda/", "/rare-ayurveda-2/", "/rare-ayurveda-3/", "/rare-ayurveda-4/", "/rare-ayurveda-5/", "/rare-ganita/", "/rare-ganita-2/", "/rare-history/", "/rare-history-2/", "/rare-art/", "/rare-art-2/", "/rare-folklore/"];                 // the folders of the library's other shelves inside this scope (their own workers)

var SCOPE = self.registration.scope;               // the site root, ending in "/"
var SCOPE_PATH = new URL(SCOPE).pathname;
var PRE = "bjp-";
// a site in a subfolder of its host (https://host/reserve/) names its own caches, so that two sites of one host
// never delete each other's caches when a new edition activates
var TAG = SCOPE_PATH === "/" ? "" : SCOPE_PATH.replace(/^\/+|\/+$/g, "").replace(/[^a-z0-9]+/gi, "-") + "-";
var SHELL_CACHE = PRE + TAG + "shell-" + VERSION;
var PAGES_CACHE = PRE + TAG + "pages-" + VERSION;
var STATIC_CACHE = PRE + TAG + "static-" + VERSION;
var OWN_CACHE = new RegExp("^" + PRE + TAG + "(?:shell|pages|static)-");
var EXT_CACHE = PRE + "ext";                         // fonts and MathJax: versioned URLs, kept across deploys
var KEEP_CACHE = PRE + "offline";                    // volumes kept for offline reading
var MAX_PAGES = 160, MAX_STATIC = 400, MAX_EXT = 160;
var SLOW_MS = 3500;                                  // after this, a cached page is shown while the network catches up
var STATIC_RE = /\.(css|js|mjs|json|png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|otf|webmanifest|xml|txt)$/i;
var MATHJAX = "https://cdn.jsdelivr.net/npm/mathjax@";
var REMOTE_KEPT = "pk-remote-kept";                  // linked books kept for offline reading (written by assets/remote.js)
var REMOTE_CACHE = "pk-remote-recent", MAX_REMOTE = 80;   // the chapters of linked books read lately
var REMOTE_API = /^https:\/\/(?:[a-z-]+\.(?:wikibooks|wikisource)\.org\/w\/api\.php\?|raw\.githubusercontent\.com\/standardebooks\/[^?#]+\.xhtml$)/;
var REMOTE_IMG = /^https:\/\/(?:(?:upload|thumb)\.wikimedia\.org\/|raw\.githubusercontent\.com\/standardebooks\/[^?#]+\.(?:png|jpe?g|gif|svg|webp)$)/;

/* ------------------------------------------------------------------ install and activate */
self.addEventListener("install", function (event) {
  event.waitUntil(caches.open(SHELL_CACHE).then(function (cache) {
    return Promise.all(SHELL.map(function (p) {
      var url = SCOPE + p;
      return fetch(new Request(url, { cache: "reload", credentials: "same-origin" })).then(function (res) {
        if (!res.ok) throw new Error("precache " + p + ": " + res.status);
        return cache.put(url, res);
      });
    }));
  }));
});

self.addEventListener("activate", function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) {
      return OWN_CACHE.test(k) && k.slice(-VERSION.length - 1) !== "-" + VERSION;
    }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener("message", function (event) {
  var d = event.data || {};
  if (d.type === "skip-waiting") self.skipWaiting();
  else if (d.type === "version" && event.source) event.source.postMessage({ type: "version", version: VERSION });
});

/* ------------------------------------------------------------------ helpers */
function matchIn(req, names, opts) {
  var i = 0;
  function next() {
    if (i >= names.length) return Promise.resolve(undefined);
    var name = names[i++];
    return caches.open(name).then(function (c) { return c.match(req, opts); }).then(function (r) { return r || next(); });
  }
  return next();
}

function trim(name, max) {
  return caches.open(name).then(function (c) {
    return c.keys().then(function (keys) {
      var extra = keys.length - max, ps = [];
      for (var i = 0; i < extra; i++) ps.push(c.delete(keys[i]));
      return Promise.all(ps);
    });
  });
}

function usable(res) { return res && (res.ok || res.type === "opaque"); }

/* the address under which a page is cached: no query, "…/" stored as "…/index.html" */
function pageKey(url) {
  var p = url.pathname;
  if (p.charAt(p.length - 1) === "/") p += "index.html";
  return url.origin + p;
}

function isPage(rel) {
  return rel === "" || /\/$/.test(rel) || /\.html$/i.test(rel);
}

/* ------------------------------------------------------------------ strategies */
function pageResponse(event, req, url) {
  var key = pageKey(url);
  return caches.open(PAGES_CACHE).then(function (c) { return c.match(key, { ignoreSearch: true }); }).then(function (hit) {
    return hit || pageFromNetwork(event, req, url, key);
  }, function () { return pageFromNetwork(event, req, url, key); });
}

function pageFromNetwork(event, req, url, key) {
  var cached = function () { return matchIn(key, [PAGES_CACHE, KEEP_CACHE, SHELL_CACHE], { ignoreSearch: true }); };
  var net = fetch(req);
  // the copy is stored in the background (the event is kept alive until it is written)
  event.waitUntil(net.then(function (res) {
    if (!(res && res.ok && res.type === "basic" && !res.redirected)) return null;
    var a = res.clone(), b = res.clone();
    return Promise.all([
      caches.open(PAGES_CACHE).then(function (c) { return c.put(key, a); }).then(function () { return trim(PAGES_CACHE, MAX_PAGES); }),
      // a page of a kept volume is refreshed in place
      caches.open(KEEP_CACHE).then(function (c) { return c.match(key).then(function (old) { return old ? c.put(key, b) : null; }); })
    ]);
  }).catch(function () { /* offline or storage full */ }));
  return new Promise(function (resolve) {
    var done = false;
    function finish(r) { if (!done) { done = true; resolve(r); } }
    var timer = setTimeout(function () {
      cached().then(function (r) { if (r) finish(r); });
    }, SLOW_MS);
    net.then(function (res) { clearTimeout(timer); finish(res); }, function () {
      clearTimeout(timer);
      cached().then(function (r) { finish(r || fallback(req, url)); });
    });
  });
}

/* not cached and no network: a full page load goes to the offline page; a page fetched by script fails,
   so that the theme falls back to a full page load (which then lands on the offline page) */
function fallback(req, url) {
  if (req.mode === "navigate") {
    var rel = url.pathname.indexOf(SCOPE_PATH) === 0 ? url.pathname.slice(SCOPE_PATH.length) : "";
    return Response.redirect(SCOPE + "offline.html" + (rel ? "?from=" + encodeURIComponent(rel) : ""), 302);
  }
  return Response.error();
}

function cacheFirst(event, req, store, max) {
  // the site's own style sheets and scripts are linked as assets/x.css?v=<content mark>: the copy of this edition is
  // kept under the plain name (the caches are those of this edition only)
  var own = new URL(req.url).origin === self.location.origin;
  return matchIn(req, [SHELL_CACHE, STATIC_CACHE, KEEP_CACHE, EXT_CACHE], own ? { ignoreSearch: true } : undefined).then(function (hit) {
    if (hit) return hit;
    return fetch(req).then(function (res) {
      if (usable(res)) {
        var copy = res.clone();
        event.waitUntil(caches.open(store).then(function (c) { return c.put(req, copy); })
          .then(function () { return trim(store, max); }).catch(function () { /* ignore */ }));
      }
      return res;
    });
  });
}

function networkFirst(event, req, store) {
  return fetch(req).then(function (res) {
    if (res && res.ok) {
      var copy = res.clone();
      event.waitUntil(caches.open(store).then(function (c) { return c.put(req, copy); }).catch(function () { /* ignore */ }));
    }
    return res;
  }, function () {
    return matchIn(req, [store, SHELL_CACHE, STATIC_CACHE], { ignoreSearch: true }).then(function (r) { return r || Response.error(); });
  });
}

function staleWhileRevalidate(event, req, store) {
  var net = fetch(req);
  event.waitUntil(net.then(function (res) {
    if (!usable(res)) return null;
    return caches.open(store).then(function (c) { return c.put(req, res.clone()); });
  }).catch(function () { /* offline: a cached copy is used */ }));
  return caches.open(store).then(function (c) { return c.match(req); }).then(function (hit) {
    return hit || net.then(function (res) { return res.clone(); }, function () { return Response.error(); });
  });
}

/* the search index for the page that asks for it: its book's, or the titles of the library */
function searchIndex(event, req) {
  var page = "";
  try {
    var ref = new URL(req.referrer);
    if (ref.origin === self.location.origin && ref.pathname.indexOf(SCOPE_PATH) === 0) page = ref.pathname.slice(SCOPE_PATH.length);
  } catch (e) { page = ""; }
  var book = null;
  for (var i = 0; i < BOOKS.length; i++) {
    if (page.indexOf(BOOKS[i] + "/") === 0) { book = BOOKS[i]; break; }
  }
  var url = SCOPE + (book ? book + "/search.json" : "search/titles.json");
  return cacheFirst(event, new Request(url, { credentials: "same-origin" }), STATIC_CACHE, MAX_STATIC);
}

/* a video of a kept volume: players ask for byte ranges, which a cached whole file must answer with 206 */
var MEDIA_RE = /\.(mp4|m4v|webm|ogv)$/i;
function mediaResponse(event, req) {
  var range = req.headers.get("range");
  return matchIn(req.url, [KEEP_CACHE, STATIC_CACHE], { ignoreSearch: true }).then(function (hit) {
    if (!hit) return fetch(req);
    if (!range) return hit;
    return hit.arrayBuffer().then(function (buf) {
      var m = /bytes=(\d*)-(\d*)/.exec(range), size = buf.byteLength;
      var start = m && m[1] !== "" ? parseInt(m[1], 10) : 0;
      var end = m && m[2] !== "" ? Math.min(parseInt(m[2], 10), size - 1) : size - 1;
      if (m && m[1] === "" && m[2] !== "") { start = Math.max(0, size - parseInt(m[2], 10)); end = size - 1; }
      if (start >= size || start > end) return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + size } });
      return new Response(buf.slice(start, end + 1), { status: 206, statusText: "Partial Content", headers: {
        "Content-Type": hit.headers.get("Content-Type") || "video/mp4",
        "Content-Range": "bytes " + start + "-" + end + "/" + size,
        "Content-Length": String(end - start + 1)
      } });
    });
  }, function () { return fetch(req); });
}

/* the text of a chapter of a linked book: from the source when it answers in time, else the copy on this device */
function remoteText(event, req) {
  var cached = function () { return matchIn(req.url, [REMOTE_KEPT, REMOTE_CACHE], { ignoreVary: true }); };
  var net = fetch(req);
  event.waitUntil(net.then(function (res) {
    if (!(res && res.ok && res.type !== "opaque")) return null;
    var copy = res.clone();
    return caches.open(REMOTE_CACHE).then(function (c) { return c.put(req.url, copy); }).then(function () { return trim(REMOTE_CACHE, MAX_REMOTE); });
  }).catch(function () { /* offline or storage full */ }));
  return new Promise(function (resolve) {
    var done = false;
    function finish(r) { if (!done) { done = true; resolve(r); } }
    var timer = setTimeout(function () { cached().then(function (r) { if (r) finish(r); }); }, SLOW_MS);
    net.then(function (res) { clearTimeout(timer); finish(res); }, function () {
      clearTimeout(timer);
      cached().then(function (r) { finish(r || Response.error()); });
    });
  });
}

function remoteImage(event, req) {
  return matchIn(req.url, [REMOTE_KEPT], { ignoreVary: true }).then(function (hit) { return hit || fetch(req); }, function () { return fetch(req); });
}

/* ------------------------------------------------------------------ routing */
self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  // "Keep for offline reading" (assets/app.js) stores its own copies: pass its requests straight through
  if (req.headers.get("X-BJP-Keep")) return;
  var url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (url.pathname.indexOf(SCOPE_PATH) !== 0) return;
    for (var s = 0; s < OTHER_SHELVES.length; s++) if (url.pathname.indexOf(OTHER_SHELVES[s]) === 0) return;
    var rel = url.pathname.slice(SCOPE_PATH.length);
    if (rel === "sw.js" || rel.indexOf("livereload") === 0) return;
    if (isPage(rel)) { event.respondWith(pageResponse(event, req, url)); return; }
    if (rel === "search/search_index.json") { event.respondWith(searchIndex(event, req)); return; }
    if (rel.indexOf("search/") === 0) { event.respondWith(cacheFirst(event, req, STATIC_CACHE, MAX_STATIC)); return; }
    if (rel === "library.json" || rel === "sitemap.xml" || rel === "manifest.webmanifest") {
      event.respondWith(networkFirst(event, req, STATIC_CACHE));
      return;
    }
    if (MEDIA_RE.test(rel)) { event.respondWith(mediaResponse(event, req)); return; }
    if (STATIC_RE.test(rel)) event.respondWith(cacheFirst(event, req, STATIC_CACHE, MAX_STATIC));
    return;
  }
  if (REMOTE_API.test(req.url)) { event.respondWith(remoteText(event, req)); return; }
  if (REMOTE_IMG.test(req.url)) { event.respondWith(remoteImage(event, req)); return; }
  if (url.hostname === "fonts.googleapis.com") event.respondWith(staleWhileRevalidate(event, req, EXT_CACHE));
  else if (url.hostname === "fonts.gstatic.com" || req.url.indexOf(MATHJAX) === 0) event.respondWith(cacheFirst(event, req, EXT_CACHE, MAX_EXT));
});
