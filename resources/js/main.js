let promptUserRebelsWithin5 = true;

document.addEventListener("DOMContentLoaded", () => {
    // TODO Refactor this
    for (let [key, value] of Object.entries(localStorage)) {
        switch (value) {
            case "Planet":
                document.getElementById(key.toLowerCase()).checked = true;
                numSelectedSystems++;
                break;
            default:
                break;
        }
    }

    setupAppearance();
    loadVariantSettings();
    updateNumberOfSelectedSystems();
    setupBuildQueue();
    setupRoundMarkers();
});

const planetnames = [
    ["Coruscant", "Rebel Base"],
    ["Felucia", "Mon Calamari", "Saleucami"],
    ["Mygeeto", "Ord Mantell"],
    ["Kashyyyk", "Malastare", "Mandalore"],
    ["Alderaan", "Cato Neimoidia", "Corellia"],
    ["Bothawui", "Kessel", "Nal Hutta", "Toydaria"],
    ["Geonosis", "Rodia", "Ryloth"],
    ["Naboo", "Sullust", "Utapau"],
    ["Bespin", "Mustafar"],
];

// Headings for the groups in planetnames, in the same order
const regionNames = [
    "Starting systems",
    "Region 1",
    "Region 2",
    "Region 3",
    "Region 4",
    "Region 5",
    "Region 6",
    "Region 7",
    "Region 8",
];

// Systems whose loyalty is set by the rules and can't be changed
const FIXED_LOYALTY = { Coruscant: "radioempire", "Rebel Base": "radiorebel" };

// Build queue rows are made from #buildtemplate, one per planet. Each row is identified
// by data-planet="<name>" and each input by data-choice="blockade|subjugate|radio...",
// so the page has no duplicate ids (several planet names also contain spaces).
function getPlanetRow(planetname) {
    return document.querySelector(
        `#buildqueue [data-planet="${CSS.escape(planetname)}"]`
    );
}

function setupBuildQueue() {
    const queue = document.getElementById("buildqueue");

    planetnames.forEach((region, index) => {
        const group = document.createElement("div");
        group.className = "bq-region";
        const heading = document.createElement("h6");
        heading.className = "bq-region__title";
        heading.textContent = regionNames[index];
        group.append(heading);
        region.forEach((planet) => group.append(createPlanetRow(planet)));
        queue.append(group);
    });

    Object.entries(FIXED_LOYALTY).forEach(([planet, choice]) =>
        setDefaultBuildOptions(planet, choice)
    );

    loadBuildQueueSettings();
    setupBuildSummary();
    updateBuildQueue();

    // Save and recount as soon as anything changes, so a reload doesn't lose it
    queue.addEventListener("change", () => {
        saveBuildQueueSettings();
        updateBuildQueue();
    });
    document.getElementById("bqReset").addEventListener("click", resetBuildQueueChoices);
}

// One row: name, what the system produces, Blockaded/Subjugated toggles and loyalty.
// Every input gets its own radio group and a name for screen readers ("Naboo: Rebel-Loyal").
function createPlanetRow(planetname) {
    const row = document.getElementById("buildtemplate").content.firstElementChild.cloneNode(true);
    row.dataset.planet = planetname;
    row.querySelector(".planetname").textContent = planetname;
    row.querySelector(".bq-seg").setAttribute("aria-label", planetname + " loyalty");

    const prod = row.querySelector(".bq-prod");
    const resources = getPlanetsBuildResources(planetname);
    resources.forEach(([kind, shape, slot]) => {
        const chip = document.createElement("span");
        chip.className = "bq-prod__chip";
        chip.setAttribute("aria-hidden", "true");
        chip.innerHTML = `<span class="bq-shape bq-shape--${shape}"></span>`;
        chip.append((kind === "ground" ? "G" : "S") + slot);
        prod.append(chip);
    });
    const description = document.createElement("span");
    description.className = "visually-hidden";
    description.textContent = "Builds " + resources.map(describeUnit).join(", ");
    prod.append(description);

    row.querySelectorAll(".form-check-input").forEach((input) => {
        input.setAttribute("aria-label", planetname + ": " + input.dataset.label);
        if (input.type === "radio") {
            input.name = planetname + "RadioOptions";
            input.checked = input.dataset.choice === "radioneutral";
        }
    });
    return row;
}

const UNIT_STRENGTH = { tri: 1, cir: 2, squ: 3 };

// e.g. "ground unit of 1 strength in space 1"
function describeUnit([kind, shape, slot]) {
    return `${kind} unit of ${UNIT_STRENGTH[shape]} strength in space ${slot}`;
}

function setupRoundMarkers() {
    // Set Rebel Rep
    const rebelrep = document.getElementById(GetSettingValueByKey("rebelrep"));
    if (rebelrep) {
        document.getElementById("round_14").checked = false;
        rebelrep.checked = true;
    }

    // Set Round
    const savedRound = document.getElementById(GetSettingValueByKey("round"));
    if (savedRound) {
        for (
            let counter = 1;
            counter < parseInt(getRoundNumber(savedRound.id));
            counter++
        ) {
            const round = document.getElementById("round_" + counter);
            round.disabled = true;
            round.checked = false;
        }

        savedRound.disabled = true;
        savedRound.checked = true;

        updateRoundNumber(getRoundNumber(savedRound.id));
    }
}

const GetSettingsByValue = (val, includes = false) => {
    let settings = new Array();
    for (let [key, value] of Object.entries(localStorage)) {
        if (includes && value.includes(val)) {
            settings.push(key + "," + value);
        } else if (value == val) {
            settings.push(key + "," + value);
        }
    }
    return settings;
};

const GetSettingValueByKey = (keytofind) => {
    for (let [key, value] of Object.entries(localStorage)) {
        if (key == keytofind) {
            return value;
        }
    }

    return "";
};

const SaveSetting = (key, value) => {
    localStorage.setItem(key, value);
};

const RemoveSetting = (val) => {
    for (let [key, value] of Object.entries(localStorage)) {
        if (value === val) {
            localStorage.removeItem(key);
        }
    }
};

// Each saved choice is stored as key "<planet>,<choice>" with value "buildchk".
// Neutral is the default, so only blockade/subjugate/Empire/Rebel choices are stored.
// Disabled inputs (Coruscant and Rebel Base's fixed loyalty) are always set on load.
function saveBuildQueueSettings() {
    RemoveSetting("buildchk");

    planetnames.flat().forEach((planetname) => {
        getPlanetRow(planetname)
            .querySelectorAll(
                ".form-check-input:checked:not([data-choice=radioneutral]):not(:disabled)"
            )
            .forEach((input) => {
                SaveSetting(planetname + "," + input.dataset.choice, "buildchk");
            });
    });
}

function loadBuildQueueSettings() {
    GetSettingsByValue("buildchk").forEach((planet) => {
        const [planetName, choice] = planet.split(",");
        const row = getPlanetRow(planetName);
        const input = row && row.querySelector(`[data-choice="${CSS.escape(choice)}"]`);
        if (input) {
            input.checked = true;
        }
    });
}

function setDefaultBuildOptions(planetname, selection) {
    getPlanetRow(planetname)
        .querySelectorAll("[type=radio]")
        .forEach((radio) => {
            if (radio.dataset.choice === selection) {
                radio.checked = true;
            }
            radio.disabled = true;
        });
}

// What a system adds to the queue this round, by the variant's rules:
// blockaded/sabotaged: nothing; Empire-loyal: all its units for the Empire;
// subjugated (any loyalty): only its first unit, for the Empire; Rebel-loyal: all for the Rebels.
function getBuilds(planetname, loyalty, isBlockaded, isSubjugated) {
    const resources = getPlanetsBuildResources(planetname);
    if (isBlockaded) return null;
    if (loyalty === "radioempire") return { side: "emp", resources };
    if (isSubjugated) return { side: "emp", resources: resources.slice(0, 1) };
    if (loyalty === "radiorebel") return { side: "rebel", resources };
    return null;
}

const BUILD_SIDES = [
    ["emp", "Empire"],
    ["rebel", "Rebels"],
];

// The queue panel: per side, a row per build queue space with Ground and Space cells.
// Each count chip has the id "build-<side>-<ground|space>-<tri|cir|squ>-<space>".
function setupBuildSummary() {
    const sides = document.getElementById("bqSides");
    BUILD_SIDES.forEach(([side, name]) => {
        let html = `<section class="bq-side bq-side--${side}">
            <h6 class="bq-side__title"><span>${name}</span><span class="bq-side__total"><span id="bqTotal-${side}">0</span> <span id="bqUnits-${side}">units</span></span></h6>
            <div class="bq-grid"><span></span><span class="bq-grid__head">Ground</span><span class="bq-grid__head">Space</span>`;
        [1, 2, 3].forEach((slot) => {
            html += `<span class="bq-grid__slot">Space ${slot}</span>`;
            ["ground", "space"].forEach((kind) => {
                html += `<div class="bq-cell">`;
                ["tri", "cir", "squ"].forEach((shape) => {
                    html += `<span class="bq-chip d-none" id="build-${side}-${kind}-${shape}-${slot}">` +
                        `<span class="bq-shape bq-shape--${shape}" aria-hidden="true"></span>` +
                        `<span class="bq-chip__n">0</span>` +
                        `<span class="visually-hidden"> ${kind} units of ${UNIT_STRENGTH[shape]} strength</span></span>`;
                });
                html += `<span class="bq-none">Nothing</span></div>`;
            });
        });
        sides.insertAdjacentHTML("beforeend", html + "</div></section>");
    });
}

// Recounts the queue from the current choices and marks rows changed from the starting setup
function updateBuildQueue() {
    const counts = {};
    const totals = { emp: 0, rebel: 0 };
    let changed = 0;

    planetnames.flat().forEach((planetname) => {
        const row = getPlanetRow(planetname);
        const isChecked = (choice) => row.querySelector(`[data-choice=${choice}]`).checked;
        const loyalty = row.querySelector("[type=radio]:checked").dataset.choice;
        const isBlockaded = isChecked("blockade");
        const isSubjugated = isChecked("subjugate");

        const isChanged = isBlockaded || isSubjugated ||
            loyalty !== (FIXED_LOYALTY[planetname] || "radioneutral");
        row.classList.toggle("bq-row--changed", isChanged);
        if (isChanged) changed++;

        const builds = getBuilds(planetname, loyalty, isBlockaded, isSubjugated);
        if (!builds) return;
        builds.resources.forEach(([kind, shape, slot]) => {
            const id = `build-${builds.side}-${kind}-${shape}-${slot}`;
            counts[id] = (counts[id] || 0) + 1;
            totals[builds.side]++;
        });
    });

    document.querySelectorAll("#bqSides .bq-chip").forEach((chip) => {
        const count = counts[chip.id] || 0;
        chip.classList.toggle("d-none", count === 0);
        chip.querySelector(".bq-chip__n").textContent = count;
    });
    document.querySelectorAll("#bqSides .bq-cell").forEach((cell) => {
        cell.querySelector(".bq-none").classList.toggle("d-none", !!cell.querySelector(".bq-chip:not(.d-none)"));
    });

    BUILD_SIDES.forEach(([side]) => {
        document.getElementById("bqTotal-" + side).textContent = totals[side];
        document.getElementById("bqUnits-" + side).textContent = totals[side] === 1 ? "unit" : "units";
    });
    document.getElementById("bqEmpireTotal").textContent = totals.emp;
    document.getElementById("bqRebelTotal").textContent = totals.rebel;
    document.getElementById("bqChanged").textContent =
        changed === 0 ? "No changes from the starting setup" :
            changed + (changed === 1 ? " system changed" : " systems changed");
}

// Back to the starting setup: nothing blockaded or subjugated, every system neutral
// except the fixed ones
function resetBuildQueueChoices() {
    planetnames.flat().forEach((planetname) => {
        getPlanetRow(planetname).querySelectorAll(".form-check-input").forEach((input) => {
            if (input.disabled) return;
            input.checked = input.dataset.choice === "radioneutral";
        });
    });
    saveBuildQueueSettings();
    updateBuildQueue();
}


function getPlanetsBuildResources(planetname) {
    // Each planet can have one or two resources that it produces
    // Resources are returned in arrays
    switch (planetname) {
        case "Alderaan":
        case "Coruscant":
        case "Felucia":
        case "Malastare":
        case "Kessel":
        case "Rodia":
        case "Ryloth":
            return [["ground", "tri", 1]];
        case "Bespin":
        case "Bothawui":
        case "Saleucami":
            return [["ground", "cir", 1]];
        case "Cato Neimoidia":
            return [
                ["space", "tri", 2],
                ["ground", "cir", 2],
            ];
        case "Geonosis":
            return [
                ["space", "tri", 2],
                ["ground", "squ", 2],
            ];
        case "Kashyyyk":
            return [
                ["ground", "tri", 1],
                ["ground", "tri", 1],
            ];
        case "Mandalore":
        case "Naboo":
        case "Nal Hutta":
            return [
                ["ground", "tri", 1],
                ["space", "tri", 1],
            ];
        case "Corellia":
        case "Mon Calamari":
            return [
                ["space", "tri", 3],
                ["space", "squ", 3],
            ];
        case "Mustafar":
            return [
                ["space", "tri", 2],
                ["space", "cir", 2],
            ];
        case "Mygeeto":
            return [
                ["space", "tri", 2],
                ["ground", "squ", 2],
            ];
        case "Ord Mantell":
            return [
                ["ground", "cir", 2],
                ["space", "cir", 2],
            ];
        case "Rebel Base":
            return [
                ["space", "tri", 1],
                ["ground", "tri", 1],
            ];
        case "Sullust":
            return [
                ["ground", "tri", 2],
                ["ground", "squ", 2],
            ];
        case "Toydaria":
            return [["space", "cir", 2]];
        case "Utapau":
            return [
                ["space", "cir", 3],
                ["space", "squ", 3],
            ];
        default:
            break;
    }
}

// ---------- Appearance (light / dark) ----------
// The choice is "auto" (follow the device), "light" or "dark", saved under THEME_KEY.
// A script in index.html's <head> applies it before the page draws; this keeps it
// updated when the player changes it, or when the device switches while on Auto.
const THEME_KEY = "theme";
const deviceDarkMode = window.matchMedia("(prefers-color-scheme: dark)");

function getAppearance() {
    const saved = GetSettingValueByKey(THEME_KEY);
    return ["auto", "light", "dark"].includes(saved) ? saved : "auto";
}

function applyAppearance(choice) {
    const dark = choice === "dark" || (choice === "auto" && deviceDarkMode.matches);
    document.documentElement.setAttribute("data-bs-theme", dark ? "dark" : "light");

    // Browser/system bar matches the header colour of the active theme
    const headerColour = getComputedStyle(document.documentElement).getPropertyValue("--swr-header-bg").trim();
    if (headerColour) {
        document.querySelector('meta[name="theme-color"]').setAttribute("content", headerColour);
    }
}

function setupAppearance() {
    const choice = getAppearance();
    document.querySelectorAll("input[name='theme']").forEach((radio) => {
        radio.checked = radio.value === choice;
        radio.addEventListener("change", () => {
            SaveSetting(THEME_KEY, radio.value);
            applyAppearance(radio.value);
        });
    });
    deviceDarkMode.addEventListener("change", () => applyAppearance(getAppearance()));
    applyAppearance(choice);
}

function resetGame() {
    // Clear game progress (round, reputation, remote systems, build queue) but keep
    // the player's settings: expansions/variants ("chk..." keys) and Appearance.
    // The reload then rebuilds the page from the remaining settings.
    Object.keys(localStorage).forEach((key) => {
        if (!key.startsWith("chk") && key !== THEME_KEY) {
            localStorage.removeItem(key);
        }
    });

    location.reload();
}

function searchCardList() {
    // Matches the card name or its effect
    const query = document.getElementById("searchbar").value.trim().toUpperCase();
    let shown = 0;

    document.querySelectorAll(".cardlist").forEach((row) => {
        const match = row.textContent.toUpperCase().includes(query);
        row.classList.toggle("d-none", !match);
        if (match) shown++;
    });
    document.getElementById("cardlistEmpty").classList.toggle("d-none", shown > 0);
}

// Each settings switch swaps a block of rule text: [shown when ON, shown when OFF]
const variantSections = {
    "chkROTE-Units": ["ROTE-Setup", "Base-Setup"],
    "chkROTE-TacticCards": ["ROTE-Battles", "Base-Battles"],
    "chkvar-Movement": ["var-movement", "Base-movement"],
    "chkvar-Deployment": ["var-Empiredeploy", "Base-Empiredeploy"],
    "chkvar-UnPlayableMissions": ["var-Unplayablemissions", "Base-Unplayablemissions"],
    "chkvar-ActionCardExecution": ["var-ActionCardExecution", "Base-ActionCardExecution"],
};

function loadVariantSettings() {
    Object.keys(variantSections).forEach((id) => {
        const enabled = GetSettingValueByKey(id) === "true";
        document.getElementById(id).checked = enabled;
        setVariant(id, enabled);
    });
}

function chkClick(cb) {
    setVariant(cb.id, cb.checked);
    SaveSetting(cb.id, cb.checked);
}

// Shows the variant's rule text and hides the base text (or the reverse),
// based on the switch's actual state rather than flipping whatever is shown
function setVariant(variantName, enabled) {
    const sections = variantSections[variantName];
    if (!sections) return;

    setElementVisible(sections[0], enabled);
    setElementVisible(sections[1], !enabled);
}

function setElementVisible(className, visible) {
    // Some sections appear more than once on the page, so they're marked with a class
    document.querySelectorAll("." + className).forEach((element) => {
        element.classList.toggle("d-none", !visible);
    });
}

document.getElementById("searchbar").addEventListener("input", (e) => {
    searchCardList();
});

let numSelectedSystems = 0;

document.querySelectorAll(".planetbtn").forEach((planetbutton) => {
    planetbutton.addEventListener("click", (event) => {
        if (planetbutton.checked == true) {
            numSelectedSystems++;
            localStorage.setItem(planetbutton.id, "Planet");
        } else {
            numSelectedSystems--;
            localStorage.removeItem(planetbutton.id);
        }

        updateNumberOfSelectedSystems();

        if (numSelectedSystems == 7) {
            showMessage(
                "Rebel Base Located",
                "The Rebel Base is on " + GetRebelBaseName() + "!"
            );
        }
    });
});

// Count, progress bar, and (once 7 are found) the Rebel Base named and its card marked
function updateNumberOfSelectedSystems() {
    document.getElementById("numselectedsystems").innerText = numSelectedSystems;

    const progress = document.getElementById("probeProgress");
    progress.setAttribute("aria-valuenow", numSelectedSystems);
    progress.querySelector(".progress-bar").style.width = (numSelectedSystems / 7) * 100 + "%";

    const found = numSelectedSystems >= 7;
    const baseName = found ? GetRebelBaseName() : null;
    document.getElementById("probeStatus").classList.toggle("probe-status--found", found);
    const baseText = document.getElementById("probeBase");
    baseText.classList.toggle("d-none", !baseName);
    baseText.textContent = baseName ? "Rebel Base: " + baseName : "";

    document.querySelectorAll(".planetbtn").forEach((planetbutton) => {
        planetbutton.nextElementSibling.classList.toggle("planetlabel--base", planetbutton.title === baseName);
    });
}

function GetRebelBaseName() {
    let rebelbase;
    document.querySelectorAll(".planetbtn").forEach((planetbutton) => {
        if (planetbutton.checked == false) {
            rebelbase = planetbutton.title;
        }
    });
    return rebelbase;
}

// The time marker is the round checkbox that is both checked and disabled
function getTimeMarker() {
    return document.querySelector("input[id^='round_']:checked:disabled");
}

function changeRound() {
    const currentRound = getTimeMarker();
    if (!currentRound) return;

    const nextRoundNumber = getRoundNumber(currentRound.id) + 1;
    const nextRound = document.getElementById("round_" + nextRoundNumber);

    // End of the track: leave the time marker where it is
    if (!nextRound) return;

    // Time marker reaching the reputation marker ends the game; keep both markers visible
    if (nextRound.checked) {
        showMessage(
            "Rebels Win!",
            "The time marker has reached the reputation marker. The Rebellion has won the game."
        );
        return;
    }

    currentRound.checked = false;
    nextRound.checked = true;
    nextRound.disabled = true;

    updateRoundNumber(nextRoundNumber);
    SaveSetting("round", nextRound.id);

    checkIfRebelRepLessThan5(nextRoundNumber);
}

function updateRoundNumber(roundnumber) {
    document.getElementById("roundnumber").innerHTML = roundnumber;
}

// The round tracker has no backdrop (so the rules stay readable and scrollable beside it),
// which means Bootstrap won't close it on an outside click: close it here instead.
// Clicks inside it, on its own button (which toggles it) and in pop-ups leave it open.
document.addEventListener("click", (event) => {
    const panel = document.getElementById("roundtracker");
    if (!panel.classList.contains("show")) return;
    if (
        panel.contains(event.target) ||
        event.target.closest("[data-bs-target='#roundtracker']") ||
        event.target.closest(".modal")
    ) {
        return;
    }
    bootstrap.Offcanvas.getOrCreateInstance(panel).hide();
});

function checkIfRebelRepLessThan5(currentRoundNumber) {
    if (getRebelRep() - currentRoundNumber <= 5) {
        if (promptUserRebelsWithin5) {
            showMessage(
                "Crossing The Finish Line",
                "Rebels are now within FIVE rounds of winning the game. The Empire's Movement & Deployment rules have changed"
            );
            promptUserRebelsWithin5 = false;
        }
    } else {
        promptUserRebelsWithin5 = true;
    }
}

function setRebelRep(id) {
    const selected = document.getElementById(id);

    // Clicking the current reputation marker would leave none selected; keep it
    if (!selected.checked) {
        selected.checked = true;
        return;
    }

    document.querySelectorAll("input[id^='round_']").forEach((round) => {
        if (round.checked && !round.disabled && round.id !== id) {
            round.checked = false;
        }
    });

    SaveSetting("rebelrep", id);

    const currentRound = getTimeMarker();
    if (currentRound) {
        checkIfRebelRepLessThan5(getRoundNumber(currentRound.id));
    }
}

function getRebelRep() {
    const rep = document.querySelector(
        "input[id^='round_']:checked:not(:disabled)"
    );
    return rep ? getRoundNumber(rep.id) : 0;
}

function getRoundNumber(roundID) {
    return parseInt(roundID.split("_")[1]);
}

var dice = {
    sides: 6,
    roll: function () {
        var randomNumber = Math.floor(Math.random() * this.sides) + 1;
        return randomNumber;
    },
};

// Returns the modal's existing Bootstrap instance, creating it only the first time.
// Creating a new instance on every use left extra event listeners behind.
function getModal(id) {
    const element = document.getElementById(id);
    return bootstrap.Modal.getInstance(element) || new bootstrap.Modal(element);
}

// Shows the app's message box (used instead of the browser's alert(), which looks
// out of place, especially when the app is installed and running full screen)
function showMessage(title, body) {
    document.getElementById("messageBoxTitle").textContent = title;
    document.getElementById("messageBoxBody").textContent = body;
    getModal("messageBox").show();
}

// Which pips (see the <circle data-pip> elements in the d6 SVG) make up each face
const D6_FACES = {
    1: ["c"],
    2: ["tl", "br"],
    3: ["tl", "c", "br"],
    4: ["tl", "tr", "bl", "br"],
    5: ["tl", "tr", "c", "bl", "br"],
    6: ["tl", "tr", "ml", "mr", "bl", "br"],
};
const D6_ROLL_TICKS = 8; // faces flicker this many times...
const D6_TICK_MS = 75; // ...this far apart, matching the 600ms tumble animation in index.scss
let d6RollTimer;

function showD6Face(value) {
    const die = document.getElementById("d6");
    die.querySelectorAll(".pip").forEach((pip) => {
        pip.classList.toggle("on", D6_FACES[value].includes(pip.dataset.pip));
    });
    die.dataset.value = value;
    die.setAttribute("aria-label", "Die showing " + value);
}

// Shows the d6 modal and animates the die tumbling onto the rolled number
function rollD6(number) {
    const die = document.getElementById("d6");
    const result = document.getElementById("d6result");
    getModal("d6modal").show();

    clearInterval(d6RollTimer);
    const settle = () => {
        showD6Face(number);
        result.textContent = "You rolled a " + number;
    };

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        settle();
        return;
    }

    result.textContent = "";
    die.classList.remove("rolling");
    void die.getBoundingClientRect(); // restart the CSS animation on repeat rolls
    die.classList.add("rolling");

    let ticks = 0;
    d6RollTimer = setInterval(() => {
        ticks++;
        if (ticks >= D6_ROLL_TICKS) {
            clearInterval(d6RollTimer);
            settle();
        } else {
            showD6Face(dice.roll());
        }
    }, D6_TICK_MS);
}

// Captures all D6 button on website
document.querySelectorAll(".d6button").forEach((d6Button) => {
    d6Button.onclick = function (event) {
        // D6 links use href="#", which would otherwise scroll the page to the top
        event.preventDefault();
        var result = dice.roll();
        rollD6(result);
    };
});

var tooltipTriggerList = [].slice.call(
    document.querySelectorAll('[data-bs-toggle="tooltip"]')
);
var tooltipList = tooltipTriggerList.map(function (tooltipTriggerEl) {
    return new bootstrap.Tooltip(tooltipTriggerEl);
});
