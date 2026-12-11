/* Wanderpin: one JavaScript file for every page.
   Sections: 1 Settings | 2 Helpers | 3 API | 4 Cards | 5 Header and theme | 6 Pages | 7 Events | 8 Start */

/* ---------- 1. SETTINGS ---------- */
var API_HOST = "real-time-tripadvisor-data.p.rapidapi.com";

var CITIES = [
  ["60763", "New York"],
  ["187147", "Paris"],
  ["187791", "Rome"],
  ["186338", "London"],
  ["298184", "Tokyo"],
  ["187497", "Barcelona"],
  ["293974", "Istanbul"],
  ["293916", "Bangkok"]
];

var FILTERS = [
  ["All", null],
  ["Landmarks", /landmark|sight/],
  ["Museums", /museum/],
  ["Nature", /park|nature|garden|beach/],
  ["Tours", /tour|show|fun/]
];

/* ---------- 2. HELPERS ---------- */
function $(selector) {
  return document.querySelector(selector);
}

var main = $("#main");
var PAGE = document.body.dataset.page;
var ROOT = document.body.dataset.root;
var CARDS = {}; // Stores every card drawn on screen by id

function get(key, defaultValue) {
  try {
    var item = localStorage.getItem("wp_" + key);
    if (item !== null) {
      return JSON.parse(item);
    }
    return defaultValue;
  } catch (e) {
    return defaultValue;
  }
}

function put(key, value) {
  try {
    localStorage.setItem("wp_" + key, JSON.stringify(value));
  } catch (e) {
    // Ignore storage errors
  }
}

function esc(str) {
  if (str === null || str === undefined) {
    str = "";
  }
  return String(str).replace(/[&<>"']/g, function(char) {
    var map = {
      "&": "&amp",
      "<": "&lt",
      ">": "&gt",
      '"': "&quot",
      "'": "&apos"
    };
    return map[char];
  });
}

function shuffle(array) {
  var copy = array.slice();
  copy.sort(function() {
    return Math.random() - 0.5;
  });
  return copy;
}

function asList(data) {
  if (Array.isArray(data)) {
    return data;
  }
  if (data && data.results) {
    return data.results;
  }
  if (data && data.data) {
    return data.data;
  }
  return [];
}

function isGeo(type) {
  var nonGeoTypes = ["hotel", "restaurant", "attraction", "tour", "post"];
  return nonGeoTypes.indexOf(type) === -1;
}

function skeletons(count) {
  var html = "";
  for (var i = 0; i < count; i++) {
    var height = 140 + (i * 53) % 120;
    html += '<div class="skeleton" style="height:' + height + 'px"></div>';
  }
  return html;
}

function errorHTML(message) {
  return '<div class="error"><p>⚠️ ' + esc(message) + '</p><button class="btn" data-do="retry">Try again</button></div>';
}

function km(lat1, lon1, lat2, lon2) {
  var rad = Math.PI / 180;
  var dLat = (lat2 - lat1) * rad;
  var dLon = (lon2 - lon1) * rad;
  var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
          Math.cos(lat1 * rad) * Math.cos(lat2 * rad) *
          Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 12742 * Math.asin(Math.sqrt(a));
}

function toast(message) {
  var t = document.createElement("div");
  t.className = "toast";
  t.textContent = message;
  document.body.appendChild(t);
  setTimeout(function() {
    t.remove();
  }, 2000);
}

/* ---------- 3. API ---------- */
async function api(path, params) {
  var key = get("key", "d7d21527d7msh5eaeef68dcaafffp19da52jsne2a2e3c732ad");
  if (!key) {
    throw new Error("Add your RapidAPI key on the Profile page first.");
  }

  var queryString = new URLSearchParams(params).toString();
  var url = "https://" + API_HOST + "/" + path + "?" + queryString;
  
  var hit = get("cache_" + url, null);
  var twentyFourHours = 86400000;
  if (hit && (Date.now() - hit.t < twentyFourHours)) {
    return hit.d;
  }

  var res;
  try {
    res = await fetch(url, {
      headers: {
        "x-rapidapi-key": key,
        "x-rapidapi-host": API_HOST
      }
    });
  } catch (e) {
    throw new Error("Network problem. Check your internet connection.");
  }

  if (res.status === 401 || res.status === 403) {
    throw new Error("RapidAPI rejected your key. Check it and your subscription.");
  }
  if (res.status === 429) {
    throw new Error("Too many requests. Wait a moment and try again.");
  }
  if (!res.ok) {
    throw new Error("The API had a problem (code " + res.status + ").");
  }

  var json = await res.json();
  var d = json.data !== undefined ? json.data : json;
  put("cache_" + url, { t: Date.now(), d: d });
  return d;
}

/* ---------- 4. CARDS ---------- */
function toCard(item, type, geo, place) {
  if (!geo) geo = "";
  if (!place) place = "";

  var rawCats = item.categories || item.cuisines || item.accommodation_type || "";
  var catsString = Array.isArray(rawCats) ? rawCats.join(", ") : String(rawCats);

  return {
    id: String(item.location_id),
    type: type,
    name: item.name,
    photo: item.photo || "",
    rating: item.rating,
    reviews: item.review_count || 0,
    place: item.parent_name || item.city || place,
    geo: isGeo(type) ? String(item.location_id) : geo,
    cats: catsString
  };
}

function actionsHTML(card) {
  var likes = get("likes", []);
  var isLiked = likes.indexOf(card.id) !== -1;

  var savedList = get("saved", []);
  var isSaved = false;
  for (var i = 0; i < savedList.length; i++) {
    if (savedList[i].id === card.id) {
      isSaved = true;
      break;
    }
  }

  var likeClass = isLiked ? "on" : "";
  var likeText = isLiked ? "♥ Liked" : "♡ Like";
  var saveClass = isSaved ? "on" : "";
  var saveText = isSaved ? "✓ Saved" : "＋ Save";

  return '<button class="btn ' + likeClass + '" data-do="like">' + likeText + '</button>' +
         '<button class="btn ' + saveClass + '" data-do="save">' + saveText + '</button>';
}

function cardHTML(card, isOwn) {
  CARDS[card.id] = card;
  var params = new URLSearchParams({
    id: card.id,
    type: card.type,
    geo: card.geo || ""
  }).toString();
  var href = ROOT + "page/detail.html?" + params;

  var imgHTML = card.photo
    ? '<img src="' + esc(card.photo) + '" alt="" loading="lazy">'
    : '<div class="noimg">📍</div>';

  var ratingHTML = card.rating ? " · ⭐ " + card.rating : "";

  var ownerControls = "";
  if (isOwn) {
    ownerControls = '<div class="acts">' +
                      '<button class="btn" data-do="edit">Edit</button>' +
                      '<button class="btn" data-do="delete">Delete</button>' +
                    '</div>';
  }

  return '<article class="card" data-id="' + esc(card.id) + '">' +
           '<a href="' + href + '">' + imgHTML + '</a>' +
           '<div class="info">' +
             '<h3>' + esc(card.name) + '</h3>' +
             '<p>' + esc(card.place) + ratingHTML + '</p>' +
             '<div class="acts">' + actionsHTML(card) + '</div>' +
             ownerControls +
           '</div>' +
         '</article>';
}

/* ---------- 5. HEADER AND THEME ---------- */
function avatarHTML(profile) {
  if (profile.avatar) {
    return '<img class="avatar" src="' + esc(profile.avatar) + '" alt="">';
  }
  var name = profile.name || "T";
  var initial = name.charAt(0).toUpperCase();
  return '<span class="avatar">' + esc(initial) + '</span>';
}

function renderNav() {
  var params = new URLSearchParams(location.search);
  var q = params.get("q") || "";
  var profile = get("profile", {});

  $("#nav").innerHTML =
    '<a class="logo" href="' + ROOT + 'index.html">🧭 Wanderpin</a>' +
    '<form id="searchForm">' +
      '<input name="q" value="' + esc(q) + '" placeholder="Search a city, hotel, restaurant…" aria-label="Search">' +
      '<button class="btn primary">Search</button>' +
    '</form>' +
    '<nav>' +
      '<a href="' + ROOT + 'index.html">Home</a>' +
      '<a href="' + ROOT + 'page/saved.html">Saved</a>' +
      '<a href="' + ROOT + 'page/profile.html" aria-label="Profile">' + avatarHTML(profile) + '</a>' +
      '<button class="btn" data-do="theme" aria-label="Switch light or dark mode"></button>' +
    '</nav>';

  var prefersDark = window.matchMedia("(prefers-color-scheme:dark)").matches;
  var savedTheme = get("theme", prefersDark ? "dark" : "light");
  setTheme(savedTheme);
}

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  put("theme", theme);
  $("[data-do=theme]").textContent = theme === "dark" ? "☀️" : "🌙";
}

/* ---------- 6. PAGES ---------- */
async function homePage() {
  var params = new URLSearchParams(location.search);
  var q = params.get("q");
  var recent = get("posts", []).slice(0, 8);

  var recentHTML = "";
  if (recent.length > 0 && !q) {
    var recentCards = "";
    for (var i = 0; i < recent.length; i++) {
      recentCards += cardHTML(recent[i]);
    }
    recentHTML = '<h2>Recent posts</h2><div class="strip">' + recentCards + '</div>';
  }

  var headingText = q ? "Results for “" + esc(q) + "”" : "Discover places";

  var chipsHTML = "";
  for (var j = 0; j < FILTERS.length; j++) {
    var filterName = FILTERS[j][0];
    var activeClass = j === 0 ? "on" : "";
    chipsHTML += '<button class="btn chip ' + activeClass + '" data-f="' + j + '">' + filterName + '</button>';
  }

  var shuffleButton = q ? "" : '<button class="btn" id="shuffle">🔀 Shuffle</button>';

  main.innerHTML =
    recentHTML +
    '<h2>' + headingText + '</h2>' +
    '<div class="filters">' +
      chipsHTML +
      '<select id="minRating" aria-label="Minimum rating">' +
        '<option value="0">Any rating</option>' +
        '<option value="4">4+ stars</option>' +
        '<option value="4.5">4.5+ stars</option>' +
      '</select>' +
      '<select id="sortBy" aria-label="Sort">' +
        '<option value="">Random order</option>' +
        '<option value="rating">Top rated</option>' +
        '<option value="reviews">Most reviewed</option>' +
      '</select>' +
      shuffleButton +
    '</div>' +
    '<div id="grid" class="masonry"></div>' +
    '<div id="status"></div>';

  var feed = [];
  var activeChip = 0;

  function draw() {
    var regex = FILTERS[activeChip][1];
    var minRating = Number($("#minRating").value);
    var sortBy = $("#sortBy").value;

    var filtered = [];
    for (var i = 0; i < feed.length; i++) {
      var item = feed[i];
      var catsLower = (item.cats || "").toLowerCase();
      var matchesCategory = !regex || regex.test(catsLower);
      var matchesRating = (item.rating || 0) >= minRating;

      if (matchesCategory && matchesRating) {
        filtered.push(item);
      }
    }

    if (sortBy) {
      filtered.sort(function(a, b) {
        return (b[sortBy] || 0) - (a[sortBy] || 0);
      });
    }

    if (filtered.length > 0) {
      var cardsOutput = "";
      for (var k = 0; k < filtered.length; k++) {
        cardsOutput += cardHTML(filtered[k]);
      }
      $("#grid").innerHTML = cardsOutput;
    } else {
      $("#grid").innerHTML = '<p class="empty">No places match these filters.</p>';
    }
  }

  async function loadFeed() {
    $("#grid").innerHTML = skeletons(10);
    $("#status").innerHTML = "";

    try {
      if (q) {
        var allPosts = get("posts", []);
        var matchingPosts = [];
        var queryLower = q.toLowerCase();

        for (var i = 0; i < allPosts.length; i++) { //place and name fillter
          var combined = (allPosts[i].name + allPosts[i].place).toLowerCase();
          if (combined.indexOf(queryLower) !== -1) {
            matchingPosts.push(allPosts[i]);
          }
        }

        var rawResults = await api("location-search", { query: q });
        var apiList = asList(rawResults);
        var foundCards = [];
        for (var j = 0; j < apiList.length; j++) {
          var item = apiList[j];
          foundCards.push(toCard(item, item.type || "geo"));
        }

        feed = matchingPosts.concat(foundCards);
      } else {
        var picks = shuffle(CITIES).slice(0, 2); //two CITIES
        var promises = [];

        for (var p = 0; p < picks.length; p++) {
          (function(geoId, cityName) {
            var promise = api("attractions-search", { geo_id: geoId }).then(function(data) {
              var items = asList(data);
              var cards = [];
              for (var m = 0; m < items.length; m++) {
                cards.push(toCard(items[m], "attraction", geoId, cityName));
              }
              return cards;
            });
            promises.push(promise);
          })(picks[p][0], picks[p][1]);
        }

        var results = await Promise.allSettled(promises);
        var combinedFeed = [];
        for (var r = 0; r < results.length; r++) {
          if (results[r].status === "fulfilled") {
            combinedFeed = combinedFeed.concat(results[r].value);
          }
        }

        feed = shuffle(combinedFeed);
        if (feed.length === 0) {
          throw results[0].reason;
        }
      }
      draw();
    } catch (err) {
      $("#grid").innerHTML = "";
      $("#status").innerHTML = errorHTML(err.message);
    }
  }

  main.onclick = function(e) {
    var chipBtn = e.target.closest("[data-f]");
    if (chipBtn) {
      activeChip = Number(chipBtn.dataset.f);
      var allChips = document.querySelectorAll(".chip");
      for (var i = 0; i < allChips.length; i++) {//toggle on/of
        allChips[i].classList.toggle("on", allChips[i] === chipBtn);
      }
      draw();
    }
    if (e.target.id === "shuffle") {
      loadFeed();
    }
  };

  main.onchange = draw;
  loadFeed();
}

function headHTML(card, details) {
  var photoHTML = card.photo ? '<img src="' + esc(card.photo) + '" alt="">' : "";
  var title = esc(card.name || details.name || "Destination guide");
  var ratingText = card.rating ? " · ⭐ " + card.rating : "";
  var timeText = card.time ? " · posted " + new Date(card.time).toLocaleDateString() : "";
  var description = esc(card.text || details.description || "");

  var rawFacts = [
    details.ranking,
    details.address,          //card making
    details.phone_number,
    details.price_level || details.price,
    details.open_status
  ];

  var factsHTML = "";
  for (var i = 0; i < rawFacts.length; i++) {
    if (rawFacts[i]) {
      factsHTML += "<li>" + esc(rawFacts[i]) + "</li>";
    }                                                                     //fact applying
  }
  if (details.website) {
    factsHTML += '<li><a href="' + esc(details.website) + '" target="_blank" rel="noopener">Website</a></li>';
  }

  var photos = (details.photos || []).slice(0, 4);
  var galleryHTML = "";
  for (var j = 0; j < photos.length; j++) {
    galleryHTML += '<img src="' + esc(photos[j]) + '" alt="" loading="lazy">';
  }

  return '<div class="hero">' +
           photoHTML +
           '<div>' +
             '<h1>' + title + '</h1>' +
             '<p>' + esc(card.place || "") + ratingText + timeText + '</p>' +
             '<div class="acts">' + actionsHTML(card) + '</div>' +
             '<p>' + description + '</p>' +
             '<ul class="facts">' + factsHTML + '</ul>' +
             '<div class="gallery">' + galleryHTML + '</div>' +
           '</div>' +
         '</div>';
}

function commentsBox(id) {
  var allComments = get("comments", {});
  var list = allComments[id] || [];

  var listHTML = "";
  for (var i = 0; i < list.length; i++) {   //comment crud
    var msg = list[i];
    var dateStr = new Date(msg.t).toLocaleDateString();
    listHTML += '<li>' +
                  '<b>' + esc(msg.who) + '</b> <small>' + dateStr + '</small>' +
                  '<p>' + esc(msg.text) + '</p>' +
                  '<button class="btn" data-do="delcomment" data-i="' + i + '">Delete</button>' +
                '</li>';
  }

  $("#comments").innerHTML =
    '<h2>Comments (' + list.length + ')</h2>' +         //comment box
    '<ul class="comments">' + listHTML + '</ul>' +
    '<form id="cForm" data-id="' + esc(id) + '">' +
      '<input name="text" required placeholder="Write a comment…" aria-label="Comment">' +
      '<button class="btn primary">Post</button>' +
    '</form>';
}

async function detailPage() {
  var params = new URLSearchParams(location.search);
  var id = params.get("id");
  var type = params.get("type");

  var card = get("open", {});
  if (card.id !== id) {
    card = {
      id: id,
      type: type,                     //on click detail page
      name: "",
      place: "",
      photo: "",
      geo: params.get("geo") || ""
    };
  }

  if (type === "post") {
    var posts = get("posts", []);
    card = null;
    for (var i = 0; i < posts.length; i++) {
      if (posts[i].id === id) {
        card = posts[i];                    //verifying type
        break;
      }
    }
    if (!card) {
      main.innerHTML = errorHTML("This post no longer exists.");
      return;
    }
  }

  var details = {};
  main.innerHTML =
    '<div data-id="' + esc(id) + '">' +
      '<div id="head"></div>' +
      '<div id="status"></div>' +
      '<div id="nearby"></div>' +
      '<div id="comments"></div>' +
    '</div>';

  function draw() {
    CARDS[card.id] = card;
    $("#head").innerHTML = headHTML(card, details);
  }

  draw();
  commentsBox(id);

  if (type === "post") {
    return;
  }

  if (!isGeo(type)) {
    try {
      details = await api("location-details", { location_id: id });
      card.name = card.name || details.name;
      card.photo = card.photo || details.photo || "";
      if (card.rating === undefined || card.rating === null) {
        card.rating = details.rating;
      }
      card.place = card.place || details.city || "";
      draw();                                                                   //card internal detail
    } catch (err) {
      $("#status").innerHTML = errorHTML(err.message);
    }
  }

  var geo = isGeo(type) ? id : card.geo;
  if (!geo) {
    try {
      var searchRes = await api("location-search", {
        query: details.city || card.place,
        location_type: "geo"
      });
      var list = asList(searchRes);
      if (list.length > 0) {
        geo = list[0].location_id;                                            //LOCATION BY PLACES
      }
    } catch (e) {
      // Ignore lookup failure
    }
  }

  if (!geo) {
    $("#nearby").innerHTML = '<p class="empty">Couldn’t work out the area for nearby places.</p>';
    return;
  }

  var kinds = [
    ["hotels-search", "hotel", "🏨 Nearby hotels"],
    ["restaurants-search", "restaurant", "🍽️ Nearby restaurants"],
    ["attractions-search", "attraction", "🎡 Things to do nearby"]
  ];

  var nearbySectionsHTML = "";
  for (var k = 0; k < kinds.length; k++) {
    nearbySectionsHTML += '<h2>' + kinds[k][2] + '</h2>' +
                          '<div class="masonry" id="n' + k + '">' + skeletons(3) + '</div>';
  }
  $("#nearby").innerHTML = nearbySectionsHTML;

  for (var index = 0; index < kinds.length; index++) {
    (async function(endpoint, itemType, boxIndex) {
      var box = $("#n" + boxIndex);
      try {
        var rawData = await api(endpoint, { geo_id: geo });
        var items = asList(rawData);
        var nearbyCards = [];

        for (var m = 0; m < items.length; m++) {
          var item = items[m];
          if (String(item.location_id) === id) {
            continue;
          }

          var nearbyCard = toCard(item, itemType, geo);
          if (details.latitude && item.latitude) {
            nearbyCard.km = km(details.latitude, details.longitude, item.latitude, item.longitude);
            nearbyCard.place = nearbyCard.km.toFixed(1) + " km away";
          } else {
            nearbyCard.place = item.neighborhood || item.address || nearbyCard.place;
          }

          if (item.price) {
            nearbyCard.place += " · " + item.price;
          }
          nearbyCards.push(nearbyCard);                                                           
        }
                                                                                                          //NEAR LOCATION DISPLAY
        nearbyCards.sort(function(a, b) {
          var distA = a.km !== undefined ? a.km : 1000000000;
          var distB = b.km !== undefined ? b.km : 1000000000;
          return distA - distB;
        });

        var topSix = nearbyCards.slice(0, 6);
        if (topSix.length > 0) {
          var cardsStr = "";
          for (var c = 0; c < topSix.length; c++) {
            cardsStr += cardHTML(topSix[c]);
          }
          box.innerHTML = cardsStr;
        } else {
          box.innerHTML = '<p class="empty">Nothing found.</p>';
        }
      } catch (err) {
        box.innerHTML = errorHTML(err.message);
      }
    })(kinds[index][0], kinds[index][1], index);
  }
}

function savedPage() {
  var saved = get("saved", []);
  var cardsHTML = "";

  if (saved.length > 0) {
    for (var i = 0; i < saved.length; i++) {
      cardsHTML += cardHTML(saved[i]);
    }
  } else {
    cardsHTML = '<p class="empty">Nothing saved yet. Tap “Save” on any place.</p>';
  }

  main.innerHTML = '<h2>Saved places (' + saved.length + ')</h2>' +
                   '<div class="masonry">' + cardsHTML + '</div>';
}

function profilePage(editId) {
  var profile = get("profile", {});                                             //SAVE CRUD
  var posts = get("posts", []);
  var savedCount = get("saved", []).length;
  var likesCount = get("likes", []).length;

  var editPost = {};
  if (editId) {
    for (var i = 0; i < posts.length; i++) {
      if (posts[i].id === editId) {
        editPost = posts[i];
        break;
      }
    }
  }

  var categories = ["Landmarks", "Museums", "Nature", "Tours", "Food", "Hotel"];
  var optionsHTML = "";
  for (var c = 0; c < categories.length; c++) {
    var selected = editPost.cats === categories[c] ? "selected" : "";
    optionsHTML += "<option " + selected + ">" + categories[c] + "</option>";
  }

  var myPostsHTML = "";
  if (posts.length > 0) {
    for (var p = 0; p < posts.length; p++) {                                        //HTML OUTPUT OF HOME
      myPostsHTML += cardHTML(posts[p], true);
    }
  } else {
    myPostsHTML = '<p class="empty">No posts yet. Share your first trip above.</p>';
  }

  var formHeading = editId ? "Edit post" : "Create a post";
  var submitLabel = editId ? "Update post" : "Publish post";

  main.innerHTML =
    '<div class="profile">' +
      avatarHTML(profile) +
      '<div>' +
        '<h1>' + esc(profile.name || "Traveler") + '</h1>' +
        '<p>' + esc(profile.bio || "Add a short bio below.") + '</p>' +
        '<p><b>' + posts.length + '</b> posts · <b>' + savedCount + '</b> saved · <b>' + likesCount + '</b> likes</p>' +
      '</div>' +
    '</div>' +
    '<div class="cols">' +
      '<form id="profForm" class="box">' +
        '<h2>Edit profile</h2>' +
        '<label>Name<input name="name" value="' + esc(profile.name) + '"></label>' +
        '<label>Bio<textarea name="bio" rows="2">' + esc(profile.bio) + '</textarea></label>' +
        '<label>Avatar image URL<input name="avatar" value="' + esc(profile.avatar) + '"></label>' +
        '<label>RapidAPI key<input name="key" type="password" value="' + esc(get("key", "")) + '"></label>' +
        '<p><button class="btn primary">Save profile</button></p>' +
      '</form>' +
      '<form id="postForm" class="box">' +
        '<h2>' + formHeading + '</h2>' +
        '<input type="hidden" name="pid" value="' + esc(editId || "") + '">' +
        '<label>Title<input name="name" required value="' + esc(editPost.name) + '"></label>' +
        '<label>Place<input name="place" required value="' + esc(editPost.place) + '"></label>' +
        '<label>Category<select name="cats">' + optionsHTML + '</select></label>' +
        '<label>Image URL<input name="photo" value="' + esc(editPost.photo) + '"></label>' +
        '<label>Your story<textarea name="text" rows="3">' + esc(editPost.text) + '</textarea></label>' +
        '<p><button class="btn primary">' + submitLabel + '</button></p>' +
      '</form>' +
    '</div>' +
    '<h2>My posts</h2>' +
    '<div class="masonry">' + myPostsHTML + '</div>';
}

/* ---------- 7. EVENTS ---------- */
document.addEventListener("error", function(e) {
  if (e.target.tagName === "IMG") {
    var placeholder = document.createElement("div");
    placeholder.className = "noimg";
    placeholder.textContent = "📍";                         //error in img handling
    e.target.replaceWith(placeholder);
  }
}, true);

document.addEventListener("click", function(e) {
  var link = e.target.closest(".card a");
  if (link) {
    var cardId = link.closest(".card").dataset.id;
    put("open", CARDS[cardId]);                                     //card detail event
  }

  var btn = e.target.closest("[data-do]");
  if (!btn) {
    return;
  }

  var action = btn.dataset.do;
  var box = btn.closest("[data-id]");
  var card = box ? CARDS[box.dataset.id] : null;

  function refreshActions() {
    box.querySelector(".acts").innerHTML = actionsHTML(card);
  }

  if (action === "retry") {
    location.reload();
  } else if (action === "theme") {
    var currentTheme = document.documentElement.dataset.theme;
    setTheme(currentTheme === "dark" ? "light" : "dark");
  } else if (action === "like") {                                         //to change theme
    var likes = get("likes", []);
    var idx = likes.indexOf(card.id);
    if (idx !== -1) {
      likes.splice(idx, 1);
    } else {
      likes.push(card.id);
    }
    put("likes", likes);
    refreshActions();
  } else if (action === "save") {
    var saved = get("saved", []);
    var foundIndex = -1;
    for (var i = 0; i < saved.length; i++) {
      if (saved[i].id === card.id) {
        foundIndex = i;
        break;
      }
    }

    if (foundIndex !== -1) {
      saved.splice(foundIndex, 1);
    } else {
      saved.unshift(card);
    }
    put("saved", saved);

    if (PAGE === "saved") {
      savedPage();
    } else {                                                    
      refreshActions();
    }
  } else if (action === "edit") {
    profilePage(card.id);
    window.scrollTo(0, 0);                                            //edit section for card
  } else if (action === "delete") {
    if (confirm("Delete this post?")) {
      var posts = get("posts", []);
      var remaining = [];
      for (var j = 0; j < posts.length; j++) {
        if (posts[j].id !== card.id) {
          remaining.push(posts[j]);
        }
      }
      put("posts", remaining);
      profilePage();
    }
  } else if (action === "delcomment") {
    var allComments = get("comments", {});
    var commentIndex = Number(btn.dataset.i);
    allComments[box.dataset.id].splice(commentIndex, 1);
    put("comments", allComments);
    commentsBox(box.dataset.id);
  }
});

document.addEventListener("submit", function(e) {
  e.preventDefault();
  var form = e.target;
  var formData = new FormData(form);
  var values = {};                                                    //document post entering crud
  formData.forEach(function(value, key) {
    values[key] = value;
  });

  var formId = form.getAttribute("id");

  if (formId === "searchForm") {
    var query = values.q.trim();
    if (query) {
      location.href = ROOT + "index.html?q=" + encodeURIComponent(query);
    }
  } else if (formId === "cForm") {
    var allComments = get("comments", {});
    var targetId = form.dataset.id;
    if (!allComments[targetId]) {
      allComments[targetId] = [];
    }
    var author = get("profile", {}).name || "Traveler";
    allComments[targetId].push({
      who: author,
      text: values.text.trim(),
      t: Date.now()
    });
    put("comments", allComments);
    commentsBox(targetId);
  } else if (formId === "profForm") {
    put("profile", {
      name: values.name.trim() || "Traveler",
      bio: values.bio.trim(),
      avatar: values.avatar.trim()
    });
    put("key", values.key.trim());
    renderNav();
    profilePage();
    toast("Profile saved ✓");
  } else if (formId === "postForm") {
    var postData = {
      name: values.name.trim(),
      place: values.place.trim(),
      cats: values.cats,
      photo: values.photo.trim(),
      text: values.text.trim(),
      type: "post",
      geo: ""
    };

    var posts = get("posts", []);
    if (values.pid) {
      for (var i = 0; i < posts.length; i++) {
        if (posts[i].id === values.pid) {
          posts[i].name = postData.name;
          posts[i].place = postData.place;
          posts[i].cats = postData.cats;
          posts[i].photo = postData.photo;
          posts[i].text = postData.text;
          break;
        }
      }
      put("posts", posts);
      profilePage();
      toast("Post updated ✓");
    } else {
      postData.id = "p_" + Date.now();
      postData.time = Date.now();
      posts.unshift(postData);
      put("posts", posts);
      profilePage();
      toast("Post published ✓");
    }
  }
});

/* ---------- 8. START ---------- */
renderNav();

if (PAGE === "home") {
  homePage();
} else if (PAGE === "detail") {
  detailPage();
} else if (PAGE === "saved") {
  savedPage();
} else if (PAGE === "profile") {
  profilePage();
}