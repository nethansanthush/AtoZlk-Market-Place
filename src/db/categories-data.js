module.exports = [
  {
    slug: 'footwear',
    name_en: 'Footwear',
    name_si: 'පාවහන්',
    name_ta: 'காலணிகள்',
    color: '#0f766e',
    emoji: '👟',
    subcategories: [
      { slug: 'casual-sports-shoes', name_en: 'Casual & Sports Shoes', name_si: 'ක්‍රීඩා හා එදිනෙදා පාවහන්', name_ta: 'சாதாரண & விளையாட்டு காலணிகள்' },
      { slug: 'formal-office-shoes', name_en: 'Formal & Office Shoes', name_si: 'කාර්යාලීය පාවහන්', name_ta: 'அலுவலக காலணிகள்' },
      { slug: 'sandals-slippers', name_en: 'Sandals & Slippers', name_si: 'සෙරෙප්පු සහ සැන්ඩල්ස්', name_ta: 'செருப்புகள் மற்றும் சாண்டல்கள்' },
      { slug: 'shoe-repair-leather', name_en: 'Shoe Repair & Leather Care', name_si: 'පාවහන් අලුත්වැඩියාව', name_ta: 'காலணி பழுதுபார்ப்பு' }
    ]
  },
  {
    slug: 'clothing-textiles',
    name_en: 'Clothing & Textiles',
    name_si: 'ඇඳුම් පැළඳුම් සහ රෙදිපිළි',
    name_ta: 'ஆடைகள் & ஜவுளி',
    color: '#b45309',
    emoji: '👕',
    subcategories: [
      { slug: 'mens-wear', name_en: "Men's Clothing", name_si: 'පිරිමි ඇඳුම්', name_ta: 'ஆண்கள் ஆடைகள்' },
      { slug: 'womens-wear', name_en: "Women's Clothing & Sarees", name_si: 'කාන්තා ඇඳුම් සහ සාරි', name_ta: 'பெண்கள் ஆடைகள் & புடவைகள்' },
      { slug: 'kids-wear', name_en: 'Kids & Baby Wear', name_si: 'ළමා ඇඳුම්', name_ta: 'குழந்தைகள் ஆடைகள்' },
      { slug: 'tailoring-fabrics', name_en: 'Tailoring & Fabrics', name_si: 'මැහුම් සහ රෙදිපිළි', name_ta: 'தையல் & துணி வகைகள்' }
    ]
  },
  {
    slug: 'hardware',
    name_en: 'Hardware',
    name_si: 'හාඩ්වෙයාර් සහ ගොඩනැගිලි ද්‍රව්‍ය',
    name_ta: 'ஹார்ட்வேர் & கட்டுமான பொருட்கள்',
    color: '#334155',
    emoji: '🛠️',
    subcategories: [
      { slug: 'building-materials', name_en: 'Building Materials & Cement', name_si: 'ගොඩනැගිලි ද්‍රව්‍ය සහ සිමෙන්ති', name_ta: 'கட்டுமான பொருட்கள் & சிமெண்ட்' },
      { slug: 'paints-coatings', name_en: 'Paints & Coatings', name_si: 'තීන්ත වර්ග', name_ta: 'பெயிண்ட் வகைகள்' },
      { slug: 'plumbing-sanitary', name_en: 'Plumbing & Sanitaryware', name_si: 'ජලනල සහ සනීපාරක්ෂක උපාංග', name_ta: 'குழாய் & சுகாதார சாதனங்கள்' },
      { slug: 'power-hand-tools', name_en: 'Power & Hand Tools', name_si: 'විදුලි හා අත් ආයුධ', name_ta: 'மின் & கைக் கருவிகள்' }
    ]
  },
  {
    slug: 'stationery',
    name_en: 'Stationery',
    name_si: 'ලිපිද්‍රව්‍ය',
    name_ta: 'எழுதுபொருட்கள்',
    color: '#0369a1',
    emoji: '📚',
    subcategories: [
      { slug: 'school-books-supplies', name_en: 'School Books & Supplies', name_si: 'පාසල් පොත් සහ උපකරණ', name_ta: 'பள்ளி புத்தகங்கள் & பொருட்கள்' },
      { slug: 'office-stationery', name_en: 'Office Stationery', name_si: 'කාර්යාලීය ලිපිද්‍රව්‍ය', name_ta: 'அலுவலக எழுதுபொருட்கள்' },
      { slug: 'printing-photocopy', name_en: 'Printing & Photocopy', name_si: 'මුද්‍රණ සහ ඡායාපිටපත්', name_ta: 'அச்சு & நகல் சேவைகள்' },
      { slug: 'art-craft-supplies', name_en: 'Art & Craft Supplies', name_si: 'චිත්‍ර හා අත්කම් ද්‍රව්‍ය', name_ta: 'கலை & கைவினைப் பொருட்கள்' }
    ]
  },
  {
    slug: 'computers',
    name_en: 'Computers',
    name_si: 'පරිගණක',
    name_ta: 'கணினிகள்',
    color: '#1d4ed8',
    emoji: '💻',
    subcategories: [
      { slug: 'laptops-desktops', name_en: 'Laptops & Desktops', name_si: 'ලැප්ටොප් සහ ඩෙස්ක්ටොප්', name_ta: 'மடிக்கணினி & டெஸ்க்டாப்' },
      { slug: 'computer-repair', name_en: 'Computer Repair & Upgrades', name_si: 'පරිගණක අලුත්වැඩියාව', name_ta: 'கணினி பழுதுபார்ப்பு' },
      { slug: 'printers-accessories', name_en: 'Printers & Accessories', name_si: 'මුද්‍රණ යන්ත්‍ර සහ උපාංග', name_ta: 'பிரிண்டர் & உதிரிபாகங்கள்' },
      { slug: 'networking-it', name_en: 'Networking & IT Solutions', name_si: 'ජාලකරණ සහ තොරතුරු තාක්ෂණ සේවා', name_ta: 'நெட்வொர்க்கிங் & IT சேவைகள்' }
    ]
  },
  {
    slug: 'industrial-services',
    name_en: 'Industrial Services',
    name_si: 'කාර්මික සේවා',
    name_ta: 'தொழில்துறை சேவைகள்',
    color: '#475569',
    emoji: '🏭',
    subcategories: [
      { slug: 'welding-metal-fabrication', name_en: 'Welding & Metal Fabrication', name_si: 'වෙල්ඩින් සහ යකඩ වැඩ', name_ta: 'வெல்டிங் & உலோக வேலைகள்' },
      { slug: 'machinery-maintenance', name_en: 'Machinery Maintenance', name_si: 'යන්ත්‍රෝපකරණ නඩත්තුව', name_ta: 'இயந்திர பராமரிப்பு' },
      { slug: 'packaging-manufacturing', name_en: 'Packaging & Manufacturing', name_si: 'ඇසුරුම් සහ නිෂ්පාදන', name_ta: 'பேக்கேஜிங் & உற்பத்தி' },
      { slug: 'construction-engineering', name_en: 'Construction & Engineering', name_si: 'ඉදිකිරීම් සහ ඉංජිනේරු සේවා', name_ta: 'கட்டுமானம் & பொறியியல்' }
    ]
  },
  {
    slug: 'vegetables',
    name_en: 'Vegetables',
    name_si: 'එළවළු',
    name_ta: 'காய்கறிகள்',
    color: '#15803d',
    emoji: '🥦',
    subcategories: [
      { slug: 'fresh-upcountry-veg', name_en: 'Fresh Upcountry Vegetables', name_si: 'උඩරට නැවුම් එළවළු', name_ta: 'மலைநாட்டு புதிய காய்கறிகள்' },
      { slug: 'organic-vegetables', name_en: 'Organic Vegetables', name_si: 'කාබනික එළවළු', name_ta: 'இயற்கை காய்கறிகள்' },
      { slug: 'wholesale-veg-centres', name_en: 'Wholesale Vegetable Centres', name_si: 'තොග එළවළු මධ්‍යස්ථාන', name_ta: 'மொத்த காய்கறி நிலையங்கள்' },
      { slug: 'greens-herbs', name_en: 'Leafy Greens & Herbs', name_si: 'පලා වර්ග සහ ඖෂධීය පැළ', name_ta: 'கீரை வகைகள் & மூலிகைகள்' }
    ]
  },
  {
    slug: 'fruits',
    name_en: 'Fruits',
    name_si: 'පළතුරු',
    name_ta: 'பழங்கள்',
    color: '#ea580c',
    emoji: '🥭',
    subcategories: [
      { slug: 'local-tropical-fruits', name_en: 'Local Tropical Fruits', name_si: 'දේශීය පළතුරු', name_ta: 'உள்ளூர் வெப்பமண்டல பழங்கள்' },
      { slug: 'imported-fruits', name_en: 'Imported Fruits', name_si: 'ආනයනික පළතුරු', name_ta: 'இறக்குமதி பழங்கள்' },
      { slug: 'fruit-baskets-gifts', name_en: 'Fruit Baskets & Gift Packs', name_si: 'පළතුරු කූඩ සහ තෑගි', name_ta: 'பழக் கூடைகள்' },
      { slug: 'wholesale-fruit-stalls', name_en: 'Wholesale Fruit Stalls', name_si: 'තොග පළතුරු වෙළඳසැල්', name_ta: 'மொத்த பழக் கடைகள்' }
    ]
  },
  {
    slug: 'wholesale-retail',
    name_en: 'Wholesale & Retail',
    name_si: 'තොග සහ සිල්ලර වෙළඳාම',
    name_ta: 'மொத்த & சில்லறை வியாபாரம்',
    color: '#0e7490',
    emoji: '🏪',
    subcategories: [
      { slug: 'supermarkets-minimarts', name_en: 'Supermarkets & Mini Marts', name_si: 'සුපිරි වෙළඳසැල්', name_ta: 'சூப்பர் மார்க்கெட்டுகள்' },
      { slug: 'grocery-distributors', name_en: 'Grocery Wholesale Distributors', name_si: 'සිල්ලර බඩු තොග බෙදාහරින්නන්', name_ta: 'மளிகை மொத்த விநியோகம்' },
      { slug: 'spices-dry-rations', name_en: 'Spices & Dry Rations', name_si: 'කුළුබඩු සහ වියළි ආහාර', name_ta: 'மசாலா & உலர் உணவுப் பொருட்கள்' },
      { slug: 'household-consumables', name_en: 'Household Consumables', name_si: 'ගෘහස්ථ පාරිභෝගික භාණ්ඩ', name_ta: 'வீட்டு உபயோகப் பொருட்கள்' }
    ]
  },
  {
    slug: 'beauty-salons',
    name_en: 'Beauty & Salons',
    name_si: 'රූපලාවණ්‍ය සහ සැලෝන්',
    name_ta: 'அழகு & சலூன்கள்',
    color: '#be185d',
    emoji: '💇',
    subcategories: [
      { slug: 'bridal-hair-salons', name_en: 'Bridal & Hair Salons', name_si: 'මනාලියන් හැඩගැන්වීම සහ කොණ්ඩා සැකසුම්', name_ta: 'மணப்பெண் & சிகை அலங்காரம்' },
      { slug: 'gents-barber-shops', name_en: 'Gents Barber Shops', name_si: 'පිරිමි බාබර් සාප්පු', name_ta: 'ஆண்கள் சலூன்' },
      { slug: 'skincare-spas', name_en: 'Skincare & Spa Centres', name_si: 'සම ආරක්ෂණ සහ ස්පා මධ්‍යස්ථාන', name_ta: 'சரும பராமரிப்பு & ஸ்பா' },
      { slug: 'cosmetics-stores', name_en: 'Cosmetics & Beauty Products', name_si: 'රූපලාවණ්‍ය ද්‍රව්‍ය වෙළඳසැල්', name_ta: 'அழகுசாதனப் பொருட்கள்' }
    ]
  },
  {
    slug: 'food-beverages',
    name_en: 'Food & Beverages',
    name_si: 'ආහාර සහ පාන වර්ග',
    name_ta: 'உணவு & பானங்கள்',
    color: '#dc2626',
    emoji: '🍛',
    subcategories: [
      { slug: 'restaurants-cafes', name_en: 'Restaurants & Cafes', name_si: 'අවන්හල් සහ කැෆේ', name_ta: 'உணவகங்கள் & கபே' },
      { slug: 'bakeries-pastry', name_en: 'Bakeries & Pastry Shops', name_si: 'බේකරි සහ පේස්ට්‍රි සාප්පු', name_ta: 'பேக்கரி & இனிப்பகங்கள்' },
      { slug: 'catering-services', name_en: 'Catering Services', name_si: 'කේටරින් සේවා', name_ta: 'கேட்டரிங் சேவைகள்' },
      { slug: 'tea-juices-beverages', name_en: 'Tea, Juices & Beverages', name_si: 'තේ, පළතුරු යුෂ සහ පාන වර්ග', name_ta: 'தேநீர், பழச்சாறு & பானங்கள்' }
    ]
  },
  {
    slug: 'handicrafts',
    name_en: 'Handicrafts',
    name_si: 'අත්කම් නිර්මාණ',
    name_ta: 'கைவினைப் பொருட்கள்',
    color: '#9a3412',
    emoji: '🏺',
    subcategories: [
      { slug: 'wood-carvings-masks', name_en: 'Wood Carvings & Traditional Masks', name_si: 'ලී කැටයම් සහ වෙස් මුහුණු', name_ta: 'மரச் செதுக்கல் & முகமூடிகள்' },
      { slug: 'batik-handloom', name_en: 'Batik & Handloom Crafts', name_si: 'බතික් සහ අත්යන්ත්‍ර නිර්මාණ', name_ta: 'பாத்திக் & கைத்தறி' },
      { slug: 'pottery-brassware', name_en: 'Pottery & Brassware', name_si: 'මැටි සහ පිත්තල භාණ්ඩ', name_ta: 'மண்பாண்டம் & பித்தளை பொருட்கள்' },
      { slug: 'reed-cane-souvenirs', name_en: 'Reed, Cane & Souvenirs', name_si: 'වේවැල්, පන් සහ සමරු තිළිණ', name_ta: 'பிரம்பு & நினைவுப் பொருட்கள்' }
    ]
  },
  {
    slug: 'agricultural-equipment',
    name_en: 'Agricultural Equipment',
    name_si: 'කෘෂිකාර්මික උපකරණ',
    name_ta: 'விவசாய உபகரணங்கள்',
    color: '#3f6212',
    emoji: '🚜',
    subcategories: [
      { slug: 'tractors-farm-machinery', name_en: 'Tractors & Farm Machinery', name_si: 'ට්‍රැක්ටර් සහ ගොවි යන්ත්‍ර', name_ta: 'டிராக்டர் & பண்ணை இயந்திரங்கள்' },
      { slug: 'irrigation-water-pumps', name_en: 'Irrigation & Water Pumps', name_si: 'ජල සම්පාදන සහ වතුර පොම්ප', name_ta: 'நீர்ப்பாசன & நீர் பம்புகள்' },
      { slug: 'seeds-fertilizers', name_en: 'Seeds & Fertilizers', name_si: 'බීජ සහ පොහොර', name_ta: 'விதைகள் & உரங்கள்' },
      { slug: 'greenhouse-gardening', name_en: 'Greenhouse & Gardening Tools', name_si: 'හරිතාගාර සහ ගෙවතු උපකරණ', name_ta: 'பசுமை இல்ல & தோட்டக் கருவிகள்' }
    ]
  },
  {
    slug: 'health-services',
    name_en: 'Health Services',
    name_si: 'සෞඛ්‍ය සේවා',
    name_ta: 'சுகாதார சேவைகள்',
    color: '#059669',
    emoji: '🏥',
    subcategories: [
      { slug: 'clinics-medical-centres', name_en: 'Clinics & Medical Centres', name_si: 'වෛද්‍ය මධ්‍යස්ථාන', name_ta: 'மருத்துவ நிலையங்கள்' },
      { slug: 'pharmacies', name_en: 'Pharmacies', name_si: 'ෆාමසි', name_ta: 'மருந்தகங்கள்' },
      { slug: 'dental-eye-care', name_en: 'Dental & Eye Care', name_si: 'දන්ත හා අක්ෂි සායන', name_ta: 'பல் & கண் மருத்துவம்' },
      { slug: 'ayurveda-wellness', name_en: 'Ayurveda & Wellness', name_si: 'ආයුර්වේද සේවා', name_ta: 'ஆயுர்வேத & நலவாழ்வு' }
    ]
  },
  {
    slug: 'furniture',
    name_en: 'Furniture',
    name_si: 'ගෘහ භාණ්ඩ',
    name_ta: 'தளபாடங்கள்',
    color: '#78350f',
    emoji: '🛋️',
    subcategories: [
      { slug: 'home-living-furniture', name_en: 'Home & Living Furniture', name_si: 'නිවාස ගෘහ භාණ්ඩ', name_ta: 'வீட்டு தளபாடங்கள்' },
      { slug: 'office-furniture', name_en: 'Office Furniture', name_si: 'කාර්යාල ගෘහ භාණ්ඩ', name_ta: 'அலுவலக தளபாடங்கள்' },
      { slug: 'custom-carpentry-teak', name_en: 'Custom Carpentry & Teak', name_si: 'තේක්ක සහ වඩු කර්මාන්ත', name_ta: 'தனிப்பயன் தச்சு & தேக்கு' },
      { slug: 'mattresses-bedding', name_en: 'Mattresses & Bedding', name_si: 'මෙට්ට සහ ඇඳ ඇතිරිලි', name_ta: 'மெத்தை & படுக்கை விரிப்புகள்' }
    ]
  },
  {
    slug: 'tourist-accommodation',
    name_en: 'Tourist Accommodation',
    name_si: 'සංචාරක නවාතැන්',
    name_ta: 'சுற்றுலா தங்குமிடங்கள்',
    color: '#0284c7',
    emoji: '🏨',
    subcategories: [
      { slug: 'hotels-resorts', name_en: 'Hotels & Resorts', name_si: 'හෝටල් සහ රිසෝට්', name_ta: 'ஹோட்டல்கள் & ரிசார்ட்கள்' },
      { slug: 'villas-homestays', name_en: 'Villas & Homestays', name_si: 'විලා සහ හෝම්ස්ටේ', name_ta: 'வில்லாக்கள் & ஹோம்ஸ்டே' },
      { slug: 'guesthouses-cabanas', name_en: 'Guesthouses & Cabanas', name_si: 'නිවාඩු නිකේතන සහ කබානා', name_ta: 'விருந்தினர் மாளிகைகள்' },
      { slug: 'eco-lodges-safari', name_en: 'Eco Lodges & Safari Camps', name_si: 'පරිසර නවාතැන් සහ සෆාරි කඳවුරු', name_ta: 'சூழல் தங்குமிடங்கள் & சஃபாரி' }
    ]
  },
  {
    slug: 'pets-animals',
    name_en: 'Pets & Animals',
    name_si: 'සුරතල් සතුන් සහ සත්ව සේවා',
    name_ta: 'செல்லப்பிராணிகள் & விலங்குகள்',
    color: '#6d28d9',
    emoji: '🐾',
    subcategories: [
      { slug: 'pet-shops-food', name_en: 'Pet Shops & Pet Food', name_si: 'සුරතල් සත්ව ආහාර සහ උපාංග', name_ta: 'செல்லப்பிராணி உணவு & கடைகள்' },
      { slug: 'veterinary-clinics', name_en: 'Veterinary Clinics', name_si: 'පශු වෛද්‍ය සායන', name_ta: 'கால்நடை மருத்துவமனைகள்' },
      { slug: 'aquariums-ornamental-fish', name_en: 'Aquariums & Ornamental Fish', name_si: 'විසිතුරු මසුන් සහ මින්මැදුරු', name_ta: 'அலங்கார மீன்கள் & தொட்டிகள்' },
      { slug: 'pet-grooming-boarding', name_en: 'Pet Grooming & Boarding', name_si: 'සත්ව සුරැකුම් සහ පිරිසිදු කිරීම', name_ta: 'செல்லப்பிராணி பராமரிப்பு' }
    ]
  },
  {
    slug: 'shops-stores',
    name_en: 'Shops & Stores',
    name_si: 'සාප්පු සහ වෙළඳසැල්',
    name_ta: 'கடைகள் & விற்பனை நிலையங்கள்',
    color: '#0f766e',
    emoji: '🛍️',
    subcategories: [
      { slug: 'department-fancy-stores', name_en: 'Department & Fancy Stores', name_si: 'විසිතුරු භාණ්ඩ සහ ඩිපාට්මන්ට් ස්ටෝර්ස්', name_ta: 'பல்பொருள் அங்காடிகள்' },
      { slug: 'gift-toy-shops', name_en: 'Gift & Toy Shops', name_si: 'තෑගි සහ සෙල්ලම් බඩු සාප්පු', name_ta: 'பரிசு & பொம்மை கடைகள்' },
      { slug: 'plastic-kitchenware', name_en: 'Plastic & Kitchenware', name_si: 'ප්ලාස්ටික් සහ මුළුතැන්ගෙයි උපකරණ', name_ta: 'பிளாஸ்டிக் & சமையலறை பொருட்கள்' },
      { slug: 'bags-luggage', name_en: 'Bags & Travel Luggage', name_si: 'බෑග් සහ ගමන් මලු', name_ta: 'பைகள் & பயணப் பெட்டிகள்' }
    ]
  },
  {
    slug: 'music-sports',
    name_en: 'Music & Sports',
    name_si: 'සංගීතය සහ ක්‍රීඩා',
    name_ta: 'இசை & விளையாட்டு',
    color: '#4338ca',
    emoji: '🎸',
    subcategories: [
      { slug: 'musical-instruments', name_en: 'Musical Instruments & Audio', name_si: 'සංගීත භාණ්ඩ සහ ශබ්ද උපකරණ', name_ta: 'இசைக்கருவிகள் & ஆடியோ' },
      { slug: 'sports-gear-apparel', name_en: 'Sports Gear & Apparel', name_si: 'ක්‍රීඩා භාණ්ඩ සහ ඇඳුම්', name_ta: 'விளையாட்டு பொருட்கள் & உடைகள்' },
      { slug: 'gyms-fitness-centres', name_en: 'Gyms & Fitness Centres', name_si: 'ජිම් සහ ශාරීරික යෝග්‍යතා මධ්‍යස්ථාන', name_ta: 'உடற்பயிற்சி நிலையங்கள்' },
      { slug: 'music-academies-studios', name_en: 'Music Academies & Studios', name_si: 'සංගීත ඇකඩමි සහ ස්ටුඩියෝ', name_ta: 'இசைப் பள்ளிகள் & ஸ்டுடியோக்கள்' }
    ]
  },
  {
    slug: 'jewelry',
    name_en: 'Jewelry',
    name_si: 'ස්වර්ණාභරණ',
    name_ta: 'நகைகள்',
    color: '#b45309',
    emoji: '💍',
    subcategories: [
      { slug: 'gold-bridal-jewelry', name_en: 'Gold & Bridal Jewelry', name_si: 'රන් සහ මංගල ආභරණ', name_ta: 'தங்கம் & திருமண நகைகள்' },
      { slug: 'ceylon-gems-sapphires', name_en: 'Ceylon Gems & Sapphires', name_si: 'ලංකා මැණික් සහ නිල් මැණික්', name_ta: 'இலங்கை இரத்தினம் & நீலக்கல்' },
      { slug: 'silver-fashion-jewelry', name_en: 'Silver & Fashion Jewelry', name_si: 'රිදී සහ විලාසිතා ආභරණ', name_ta: 'வெள்ளி & பேஷன் நகைகள்' },
      { slug: 'watches-jewelry-repair', name_en: 'Watches & Jewelry Repair', name_si: 'ඔරලෝසු සහ ආභරණ අලුත්වැඩියාව', name_ta: 'கடிகாரம் & நகை பழுதுபார்ப்பு' }
    ]
  },
  {
    slug: 'electronics',
    name_en: 'Electronics',
    name_si: 'ඉලෙක්ට්‍රොනික උපකරණ',
    name_ta: 'மின்னணு சாதனங்கள்',
    color: '#0369a1',
    emoji: '📱',
    subcategories: [
      { slug: 'mobile-phones-accessories', name_en: 'Mobile Phones & Accessories', name_si: 'ජංගම දුරකථන සහ උපාංග', name_ta: 'கைபேசிகள் & உதிரிபாகங்கள்' },
      { slug: 'home-appliances-tv', name_en: 'Home Appliances & TVs', name_si: 'ගෘහස්ථ විදුලි උපකරණ සහ රූපවාහිනී', name_ta: 'வீட்டு உபயோக மின்சாதனங்கள்' },
      { slug: 'cctv-solar-security', name_en: 'CCTV, Solar & Security', name_si: 'CCTV, සූර්ය බලශක්ති සහ ආරක්ෂක පද්ධති', name_ta: 'CCTV, சோலார் & பாதுகாப்பு' },
      { slug: 'electronics-repair', name_en: 'Electronics Repair Centres', name_si: 'ඉලෙක්ට්‍රොනික අලුත්වැඩියා මධ්‍යස්ථාන', name_ta: 'மின்னணு பழுதுபார்ப்பு நிலையங்கள்' }
    ]
  },
  {
    slug: 'cars-vehicles',
    name_en: 'Cars & Vehicles',
    name_si: 'මෝටර් රථ සහ වාහන',
    name_ta: 'கார்கள் & வாகனங்கள்',
    color: '#b91c1c',
    emoji: '🚗',
    subcategories: [
      { slug: 'vehicle-sales-showrooms', name_en: 'Vehicle Sales & Showrooms', name_si: 'වාහන අලෙවි මධ්‍යස්ථාන', name_ta: 'வாகன விற்பனை நிலையங்கள்' },
      { slug: 'auto-spare-parts-tyres', name_en: 'Auto Spare Parts & Tyres', name_si: 'වාහන අමතර කොටස් සහ ටයර්', name_ta: 'வாகன உதிரிபாகங்கள் & டயர்கள்' },
      { slug: 'service-centres-garages', name_en: 'Service Centres & Garages', name_si: 'වාහන සේවා මධ්‍යස්ථාන සහ ගරාජ්', name_ta: 'வாகன சேவை & கேரேஜ்கள்' },
      { slug: 'rent-a-car-transport', name_en: 'Rent-a-Car & Transport', name_si: 'වාහන කුලියට දීම සහ ප්‍රවාහනය', name_ta: 'வாடகை கார் & போக்குவரத்து' }
    ]
  }
];
