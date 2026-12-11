
let characters = [];
let remaining = [];
let actualRemaining = [];

let gameOver = false;
let questionHistory = [];

let autoEliminate = false;
let guessMode = false;

// Versus mode: the server's versus state, or null in classic mode.
let versus = null;
let pickingCharacter = false;


const board = document.getElementById("character-board");
const answerText = document.getElementById("answer");
const askAIButton = document.getElementById("ask-ai-button");
const categoryInput = document.getElementById("category-input");
const generateBoardButton = document.getElementById("generate-board-button");
const categoryStatus = document.getElementById("category-status");
const savedBoardSelect = document.getElementById("saved-board-select");
const loadBoardButton = document.getElementById("load-board-button");
const deleteBoardButton = document.getElementById("delete-board-button");

const questionInput = document.getElementById("question-input");
const aiFeedback = document.getElementById("ai-feedback");
const feedbackMessage = document.getElementById("feedback-message");
const suggestionButton = document.getElementById("use-suggestion");

const autoEliminateToggle = document.getElementById("auto-eliminate");
const eliminationStatus = document.getElementById("elimination-status");
const guessModeButton = document.getElementById("guess-mode-button");
const boardInstructions = document.getElementById("board-instructions");

const versusTurnLabel = document.getElementById("versus-turn-label");
const modeBannerTitle = document.getElementById("mode-banner-title");
const modeBannerDetail = document.getElementById("mode-banner-detail");
const versusSetup = document.getElementById("versus-setup");
const versusGame = document.getElementById("versus-game");
const versusButton = document.getElementById("versus-button");
const difficultySlider = document.getElementById("difficulty-slider");
const difficultyValue = document.getElementById("difficulty-value");
const playerCharacterName = document.getElementById("player-character-name");
const playerCharacterSidebar = document.getElementById("player-character-sidebar");
const playerCharacterImage = document.getElementById("player-character-image");
const sidebarCharacterName = document.getElementById("sidebar-character-name");
const aiRemainingCount = document.getElementById("ai-remaining-count");
const aiQuestionBox = document.getElementById("ai-question-box");
const aiQuestionText = document.getElementById("ai-question-text");
const aiAnswerYes = document.getElementById("ai-answer-yes");
const aiAnswerNo = document.getElementById("ai-answer-no");

const attributeValues = {
    gender: ["male", "female"],
    hair: ["black", "brown", "blonde", "red"],
    eye_color: ["brown", "blue", "green", "hazel"],
    clothing_color: [
        "red", "blue", "green", "yellow",
        "purple", "orange", "black", "white"
    ],
    hair_length: ["short", "medium", "long"],
    face_shape: ["round", "oval", "square"],
    glasses: ["true", "false"],
    hat: ["true", "false"],
    beard: ["true", "false"],
    earrings: ["true", "false"]
};


function updateStats(questionCount) {
    document.getElementById("question-count").textContent =
        questionCount;

    document.getElementById("remaining-count").textContent =
        remaining.length;

    document.getElementById("turn-label").textContent =
        `Question ${questionCount + 1}`;

    document.getElementById("board-status").textContent =
        `${remaining.length} / ${characters.length} Remaining`;

    const percentage = characters.length
        ? (remaining.length / characters.length) * 100
        : 0;

    document.getElementById("progress-fill").style.width =
        `${percentage}%`;
}

function toggleCharacter(id) {
    if (gameOver || autoEliminate || guessMode) {
        return;
    }

    if (remaining.includes(id)) {

        remaining = remaining.filter(
            characterId => characterId !== id
        );

    } else {

        remaining.push(id);

    }

    updateStats(playerQuestionCount());
    renderBoard();
}

function renderBoard() {
    board.innerHTML = "";

    characters.forEach(character => {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "character";

        if (!remaining.includes(character.id)) {
            card.classList.add("eliminated");
        }
        
        if (versus && character.id === versus.player_character_id) {
            card.classList.add("player-character");
        }

        const avatar = document.createElement("div");
        avatar.className = "avatar";

        const img = document.createElement("img");
        img.src = `/static/${character.image}`;
        img.alt = character.name;
        img.className = "character-portrait";

        img.onerror = () => {
            img.remove();
            avatar.textContent = "👤";
        };

        avatar.appendChild(img);

        const name = document.createElement("h3");
        name.textContent = character.name;

        card.appendChild(avatar);
        card.appendChild(name);

        const isRemaining = remaining.includes(character.id);

        card.disabled = !pickingCharacter && (
            gameOver ||
            (guessMode && !isRemaining) ||
            (autoEliminate && !guessMode)
        );

        card.setAttribute(
            "aria-label",
            pickingCharacter
                ? `Play as ${character.name}`
                : guessMode
                ? `Guess ${character.name}`
                : isRemaining
                    ? `Eliminate ${character.name}`
                    : `Restore ${character.name}`
        );

        card.addEventListener("click", () => {
            if (pickingCharacter) {
                startVersus(character.id);
                return;
            }

            if (gameOver) return;

            if (guessMode) {
                if (remaining.includes(character.id)) {
                    guessCharacter(character.id, character.name);
                }

            } else if (!autoEliminate) {
                toggleCharacter(character.id);
            }
        });

        board.appendChild(card);
    });
}

function playerQuestionCount() {
    return questionHistory.filter(entry => !entry.ai).length;
}

function showAnswer(answer) {
    document.getElementById("yes-indicator")
        .classList.toggle("active", answer === true);

    document.getElementById("no-indicator")
        .classList.toggle("active", answer === false);
}

function renderHistory() {
    const container =
        document.getElementById("question-history");

    container.innerHTML = "";

    if (questionHistory.length === 0) {
        const empty = document.createElement("p");
        empty.className = "empty-history";
        empty.textContent = "No questions asked yet.";
        container.appendChild(empty);
        return;
    }

    [...questionHistory].reverse().forEach(entry => {
        const row = document.createElement("div");
        row.className = "history-entry";

        const question = document.createElement("span");
        question.textContent =
            entry.ai ? `AI: ${entry.question}` : entry.question;

        const answer = document.createElement("span");
        answer.className =
            `history-answer ${entry.answer ? "yes" : "no"}`;
        answer.textContent = entry.answer ? "YES" : "NO";

        row.appendChild(question);
        row.appendChild(answer);
        container.appendChild(row);
    });
}

function getQuestionText(attribute, value) {
    switch (attribute) {
        case "gender":
            return `Is your character ${value}?`;

        case "hair":
            return `Does your character have ${value} hair?`;

        case "eye_color":
            return `Does your character have ${value} eyes?`;

        case "clothing_color":
            return `Is your character wearing ${value}?`;

        case "hair_length":
            return `Does your character have ${value} hair?`;

        case "face_shape":
            return `Does your character have a ${value} face?`;

        case "glasses":
            return value
                ? "Does your character wear glasses?"
                : "Does your character not wear glasses?";

        case "hat":
            return value
                ? "Does your character wear a hat?"
                : "Does your character not wear a hat?";

        case "beard":
            return value
                ? "Does your character have a beard?"
                : "Does your character not have a beard?";

        case "earrings":
            return value
                ? "Does your character wear earrings?"
                : "Does your character not wear earrings?";

        default:
            return "Unknown question";
    }
}

async function loadGame() {
    const characterResponse = await fetch("/api/characters");
    if (!characterResponse.ok) {
        throw new Error("Could not load characters.");
    }

    characters = await characterResponse.json();

    const stateResponse = await fetch("/api/state");
    if (!stateResponse.ok) {
        throw new Error("Could not load game state.");
    }

    const state = await stateResponse.json();

    document.getElementById("board-category").textContent =
        state.category || "Character Board";

    actualRemaining = [...state.remaining];
    remaining = [...actualRemaining];

    gameOver = state.game_over;
    guessMode = false;
    pickingCharacter = false;
    versus = state.versus;

    askAIButton.disabled = gameOver;
    questionInput.disabled = gameOver;

    updateStats(state.questions_asked);
    updateBoardControls();
    renderVersus();
    renderBoard();

    // Resume if the page was reloaded during the AI's turn.
    if (versus && versus.turn === "ai" && !versus.ai_question && !gameOver) {
        takeAITurn();
    }
}

async function refreshSavedBoards(selectedId = "") {
    try {
        const response = await fetch("/api/boards");
        if (!response.ok) return;

        const savedBoards = await response.json();
        savedBoardSelect.innerHTML = "";

        const placeholder = document.createElement("option");
        placeholder.value = "";
        placeholder.textContent = savedBoards.length
            ? "Select a saved board"
            : "No saved boards yet";
        savedBoardSelect.appendChild(placeholder);

        if (savedBoards.length === 0) {
            loadBoardButton.disabled = true;
            deleteBoardButton.disabled = true;
            return;
        }

        savedBoards.forEach(savedBoard => {
            const option = document.createElement("option");
            option.value = savedBoard.id;
            option.textContent =
                `${savedBoard.category} (${savedBoard.character_count})`;
            option.selected = savedBoard.id === selectedId;
            savedBoardSelect.appendChild(option);
        });

        loadBoardButton.disabled = !savedBoardSelect.value;
        deleteBoardButton.disabled = !savedBoardSelect.value;
    } catch (error) {
        console.error("Could not load saved boards:", error);
    }
}

function resetBoardView() {
    questionHistory = [];
    guessMode = false;
    autoEliminate = false;
    autoEliminateToggle.checked = false;
    hideFeedback();
    showAnswer(null);
    renderHistory();
    answerText.textContent = "Ask a question to begin!";
    document.getElementById("result-modal").classList.add("hidden");
}

function setCategoryStatus(message, isError = false) {
    categoryStatus.textContent = message;
    categoryStatus.classList.toggle("error", isError);
}

async function generateCategoryBoard() {
    const category = categoryInput.value.trim();
    if (!category) {
        setCategoryStatus("Enter a category first.", true);
        categoryInput.focus();
        return;
    }

    generateBoardButton.disabled = true;
    loadBoardButton.disabled = true;
    generateBoardButton.textContent = "Generating…";
    setCategoryStatus("Creating the character roster…");

    try {
        const requestId = crypto.randomUUID().replace(/-/g, "");
        const boardRequest = fetch("/api/boards/generate", {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({category, request_id: requestId})
        });

        let progressDone = false;
        let failedProgressChecks = 0;
        while (!progressDone && failedProgressChecks < 5) {
            await new Promise(resolve => setTimeout(resolve, 1500));
            try {
                const progressResponse = await fetch(
                    `/api/boards/progress/${requestId}`
                );
                if (progressResponse.ok) {
                    const progress = await progressResponse.json();
                    progressDone = progress.done;
                    if (progress.phase === "roster") {
                        setCategoryStatus("Creating the character roster…");
                    } else if (progress.phase === "portraits") {
                        const activeCount = Math.max(
                            0,
                            (progress.started || 0) - progress.completed
                        );
                        const activity = activeCount
                            ? ` (${activeCount} in progress)`
                            : " (waiting for image service)";
                        setCategoryStatus(
                            `Generating portraits: ${progress.completed} / ` +
                            `${progress.total}${activity}…`
                        );
                    }
                } else {
                    failedProgressChecks += 1;
                }
            } catch (error) {
                failedProgressChecks += 1;
            }
        }

        const response = await boardRequest;
        const result = await response.json();
        if (!response.ok) {
            throw new Error(result.error || "Could not generate this board.");
        }

        resetBoardView();
        await loadGame();
        await refreshSavedBoards(result.board_id);
        setCategoryStatus(
            `Loaded ${result.character_count} characters for ${result.category}.`
        );
    } catch (error) {
        setCategoryStatus(error.message || "Board generation failed.", true);
    } finally {
        generateBoardButton.disabled = false;
        generateBoardButton.textContent = "Generate Board";
        loadBoardButton.disabled = !savedBoardSelect.value;
    }
}

async function loadSavedBoard() {
    const boardId = savedBoardSelect.value;
    if (!boardId) return;

    loadBoardButton.disabled = true;
    setCategoryStatus("Loading saved board…");

    try {
        const response = await fetch("/api/boards/load", {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({board_id: boardId})
        });
        const result = await response.json();
        if (!response.ok) {
            throw new Error(result.error || "Could not load that board.");
        }

        resetBoardView();
        await loadGame();
        setCategoryStatus(`Loaded the saved ${result.category} board.`);
    } catch (error) {
        setCategoryStatus(error.message || "Could not load that board.", true);
    } finally {
        loadBoardButton.disabled = !savedBoardSelect.value;
    }
}

async function deleteSavedBoard() {
    const boardId = savedBoardSelect.value;
    if (!boardId) return;

    const selectedOption = savedBoardSelect.selectedOptions[0];
    const boardName = selectedOption.textContent.replace(/\s\(\d+\)$/, "");
    if (!window.confirm(`Delete the saved board "${boardName}"? This cannot be undone.`)) {
        return;
    }

    loadBoardButton.disabled = true;
    deleteBoardButton.disabled = true;
    setCategoryStatus(`Deleting the ${boardName} board…`);

    try {
        const response = await fetch(`/api/boards/${encodeURIComponent(boardId)}`, {
            method: "DELETE"
        });
        const result = await response.json();
        if (!response.ok) {
            throw new Error(result.error || "Could not delete that board.");
        }

        await refreshSavedBoards();
        if (result.active_board_reset) {
            resetBoardView();
            await loadGame();
        }
        setCategoryStatus(`Deleted the saved ${result.category} board.`);
    } catch (error) {
        setCategoryStatus(error.message || "Could not delete that board.", true);
        loadBoardButton.disabled = !savedBoardSelect.value;
        deleteBoardButton.disabled = !savedBoardSelect.value;
    }
}

function showFeedback(message, suggestion = "") {
    aiFeedback.hidden = false;
    feedbackMessage.textContent = message;

    suggestionButton.hidden = !suggestion;
    suggestionButton.textContent = suggestion;

    suggestionButton.onclick = () => {
        questionInput.value = suggestion;
        aiFeedback.hidden = true;
        questionInput.focus();
    };
}

function hideFeedback() {
    aiFeedback.hidden = true;
}

function interpretFallbackQuestion(question) {
    const text = question.toLowerCase().trim();

    const supportedQuestions = {
        "does your character have blue eyes": {
            attribute: "eye_color", value: "blue"
        },
        "does your character have brown eyes": {
            attribute: "eye_color", value: "brown"
        },
        "does your character have green eyes": {
            attribute: "eye_color", value: "green"
        },
        "does your character have black hair": {
            attribute: "hair", value: "black"
        },
        "does your character have blonde hair": {
            attribute: "hair", value: "blonde"
        },
        "does your character wear glasses": {
            attribute: "glasses", value: true
        },
        "does he have spectacles": {
            attribute: "glasses", value: true
        },
        "does your character wear a hat": {
            attribute: "hat", value: true
        },
        "does your character have a beard": {
            attribute: "beard", value: true
        },
        "is your character male": {
            attribute: "gender", value: "male"
        },
        "is your character female": {
            attribute: "gender", value: "female"
        }
    };

    const normalized = text.replace(/\?$/, "").trim();

    return supportedQuestions[normalized] || null;
}

async function askAIQuestion() {
    if (gameOver || askAIButton.disabled) return;

    const question = questionInput.value.trim();

    hideFeedback();

    if (!question) {
        showFeedback("Please enter a question.");
        return;
    }

    askAIButton.disabled = true;
    questionInput.disabled = true;
    askAIButton.textContent = "Interpreting...";

    try {
        const interpretationResponse = await fetch("/api/interpret", {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({question})
        });
        const interpretation = await interpretationResponse.json();

                let interpreted = interpretation;

        // Questions the saved traits can't cover are sent to Gemini,
        // which answers about the secret character directly.
        const lookup = interpretation.needs_lookup === true;

        // Keep the practice game playable without a configured AI provider.
        // This limited fallback accepts only the phrases listed below.
        if (lookup) {
            // Handled below.
        } else if (interpretation.unavailable) {
            interpreted = interpretFallbackQuestion(question);
            if (!interpreted) {
                showFeedback(
                    interpretation.message ||
                    "The AI question helper is unavailable. Try a supported example.",
                    interpretation.suggestion ||
                    "Does your character wear glasses?"
                );
                return;
            }
            showFeedback(
                `${interpretation.message || "AI question help is unavailable."} ` +
                "I used a built-in example match for this question."
            );
        } else if (!interpretationResponse.ok || !interpretation.valid) {
            showFeedback(
                interpretation.message ||
                "Please rephrase as one yes or no question.",
                interpretation.suggestion || ""
            );
            return;
        }

        askAIButton.textContent = lookup ? "Asking Gemini..." : "Checking...";
        const response = lookup
            ? await fetch("/api/question/open", {
                method: "POST",
                headers: {"Content-Type": "application/json"},
                body: JSON.stringify({question})
            })
            : await fetch("/api/question", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    attribute: interpreted.attribute,
                    value: interpreted.value
                })
            });

        const result = await response.json();

        if (!response.ok) {
            showFeedback(
                result.error || result.message || "Question failed."
            );
            return;
        }

        hideFeedback();

        if (lookup && autoEliminate) {
            showFeedback(
                "Gemini answered this one from the character's name, " +
                "details, and portrait, so nobody was eliminated " +
                "automatically. Turn off auto-elimination to grey out " +
                "characters yourself."
            );
        }

        // Update remaining characters
        actualRemaining = [...result.remaining];

        if (autoEliminate) {
            remaining = [...actualRemaining];
        }

        // Save the question and answer
        questionHistory.push({
            question: question,
            answer: result.answer
        });

        // Display the answer
        answerText.textContent = question;
        showAnswer(result.answer);

        // Update the interface
        renderHistory();
        updateStats(result.questions_asked);
        renderBoard();

        // Clear the text box
        questionInput.value = "";

        if (versus) {
            versus.turn = "ai";
            takeAITurn();
        }

    } catch (error) {
        console.error(error);

        showFeedback(
            "Could not reach the game server."
        );

    } finally {
        askAIButton.disabled = playerLocked();
        questionInput.disabled = playerLocked();
        askAIButton.textContent = "Ask Question";
        if (versus) renderVersus();
    }
}

async function guessCharacter(id, name) {
    if (gameOver) return;

    if (!confirm(`Is ${name} your final guess?`)) {
        return;
    }

    try {
        const response = await fetch("/api/guess", {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({character_id: id})
        });

        const result = await response.json();

        if (!response.ok) {
            answerText.textContent =
                result.error || "Guess failed.";
            return;
        }

        gameOver = true;
        guessMode = false;
        updateBoardControls();
        askAIButton.disabled = true;
        questionInput.disabled = true;

        if (versus) renderVersus();

        renderBoard();

        document.getElementById("result-icon").textContent =
            result.correct ? "🏆" : "🎭";

        document.getElementById("result-title").textContent =
            result.correct ? "You Win!"
                : versus ? "The AI Wins!" : "Not Quite!";

        document.getElementById("result-message").textContent =
            result.correct
                ? `You found ${result.secret_name} after ` +
                  `${result.questions_asked} questions!`
                : `You guessed ${name}, but the secret ` +
                  `character was ${result.secret_name}.`;

        document.getElementById("result-modal")
            .classList.remove("hidden");

        document.getElementById("play-again-button").focus();
    } catch (error) {
        answerText.textContent =
            "Could not submit your guess.";
    }
}

async function restartGame() {
    try {
        const response = await fetch("/api/restart", {
            method: "POST"
        });

        if (!response.ok) {
            throw new Error("Restart failed.");
        }

        questionHistory = [];
        guessMode = false;
        showAnswer(null);
        renderHistory();

        answerText.textContent = "Ask a question to begin!";

        document.getElementById("result-modal")
            .classList.add("hidden");

        await loadGame();
        
        // New games start in Versus Mode: pick a character,
        // or press Cancel to play in Practice Mode instead.
        toggleVersusPicking();
    } catch (error) {
        answerText.textContent =
            "Could not restart the game.";
    }
}

function updateBoardControls() {
    autoEliminateToggle.checked = autoEliminate;
    autoEliminateToggle.disabled = gameOver;

    guessModeButton.disabled = playerLocked() || pickingCharacter;

    eliminationStatus.textContent = autoEliminate
        ? "Automatic Mode"
        : "Manual Mode";

    guessModeButton.classList.toggle(
        "active",
        guessMode
    );

    guessModeButton.textContent = guessMode
        ? "Cancel Guess"
        : "Guess Character";

    if (pickingCharacter) {

        boardInstructions.textContent =
            "Click the character you want to play as.";

    } else if (guessMode) {

        boardInstructions.textContent =
            "Select a character to make your final guess.";

    } else if (autoEliminate) {

        boardInstructions.textContent =
            "Characters are automatically eliminated.";

    } else {

        boardInstructions.textContent =
            "Click characters to eliminate or restore them.";

    }
}

function changeEliminationMode() {
    if (gameOver) return;

    autoEliminate = autoEliminateToggle.checked;

    guessMode = false;

    if (autoEliminate) {

        remaining = [...actualRemaining];

    }

    updateBoardControls();
    updateStats(playerQuestionCount());
    renderBoard();
}

function toggleGuessMode() {
    if (gameOver) return;

    guessMode = !guessMode;

    updateBoardControls();
    renderBoard();
}

// PLAY VS AI

function playerLocked() {
    return gameOver || (versus !== null && versus.turn === "ai");
}

function showResult(icon, title, message) {
    document.getElementById("result-icon").textContent = icon;
    document.getElementById("result-title").textContent = title;
    document.getElementById("result-message").textContent = message;
    document.getElementById("result-modal").classList.remove("hidden");
    document.getElementById("play-again-button").focus();
}


function renderVersus() {
    versusSetup.hidden = versus !== null;
    versusGame.hidden = versus === null;

    versusButton.textContent = pickingCharacter ? "Cancel" : "Play vs AI";
    versusButton.classList.toggle("active", pickingCharacter);

    document.body.classList.toggle("versus-mode", versus !== null);

    if (!versus) {

        // Hide and reset the character sidebar.
        playerCharacterSidebar.hidden = true;
        playerCharacterImage.removeAttribute("src");
        sidebarCharacterName.textContent = "";

        versusTurnLabel.textContent =
            pickingCharacter ? "Pick Your Character" : "Practice Mode";
        modeBannerTitle.textContent = "Practice Mode";
        modeBannerDetail.textContent = pickingCharacter
            ? "Pick a character to play vs the AI, or press Cancel to practice"
            : "Find the hidden character";
        return;
    }

    const playerCharacter = characters.find(
        character => character.id === versus.player_character_id
    );

    playerCharacterName.textContent =
        playerCharacter ? playerCharacter.name : "?";

    // Display the player's selected character.
    if (playerCharacter) {
        playerCharacterSidebar.hidden = false;

        playerCharacterImage.src =
            `/static/${playerCharacter.image}`;

        playerCharacterImage.alt = playerCharacter.name;

        sidebarCharacterName.textContent =
            playerCharacter.name;
    } else {
        playerCharacterSidebar.hidden = true;
        playerCharacterImage.removeAttribute("src");
        sidebarCharacterName.textContent = "";
    }

    aiRemainingCount.textContent = versus.ai_remaining_count;

    const aiTurn = versus.turn === "ai" && !gameOver;

    versusTurnLabel.textContent =
        gameOver ? "Game Over" : aiTurn ? "AI's Turn" : "Your Turn";

    modeBannerTitle.textContent = "⚔ Versus Mode";
    modeBannerDetail.textContent =
        `You are ${playerCharacterName.textContent} · ` +
        versusTurnLabel.textContent;

    aiQuestionBox.hidden = !(aiTurn && versus.ai_question);
    aiQuestionText.textContent = versus.ai_question || "";

    askAIButton.disabled = playerLocked();
    questionInput.disabled = playerLocked();
    guessModeButton.disabled = playerLocked();
}


function toggleVersusPicking() {
    if (versus) return;

    pickingCharacter = !pickingCharacter;
    guessMode = false;

    updateBoardControls();
    renderVersus();
    renderBoard();
}

async function startVersus(characterId) {
    pickingCharacter = false;

    try {
        const response = await fetch("/api/versus/start", {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({
                character_id: characterId,
                difficulty: Number(difficultySlider.value)
            })
        });
        const result = await response.json();

        if (!response.ok) {
            answerText.textContent =
                result.error || "Could not start the game.";
            updateBoardControls();
            renderVersus();
            renderBoard();
            return;
        }

        resetBoardView();
        await loadGame();
        answerText.textContent = "You go first. Ask a question!";
    } catch (error) {
        answerText.textContent = "Could not reach the game server.";
    }
}

async function takeAITurn() {
    versusTurnLabel.textContent = "AI is thinking...";

    try {
        const response = await fetch("/api/versus/ai-turn", {
            method: "POST"
        });
        const result = await response.json();

        if (!response.ok) {
            answerText.textContent =
                result.error || "The AI couldn't take its turn.";
            return;
        }

        versus = result.state;

        if (result.type === "guess") {
            gameOver = true;
            updateBoardControls();

            const guessed = characters.find(
                character => character.id === result.character_id
            );
            const guessedName = guessed ? guessed.name : "someone";

            if (result.correct) {
                showResult(
                    "🤖", "The AI Wins!",
                    `The AI guessed ${guessedName} after ` +
                    `${versus.ai_questions_asked} questions. ` +
                    `Its character was ${versus.ai_secret_name}.`
                );
            } else {
                showResult(
                    "🏆", "You Win!",
                    `The AI wrongly guessed ${guessedName}. ` +
                    `Its character was ${versus.ai_secret_name}.`
                );
            }
        }

        renderVersus();
        renderBoard();
    } catch (error) {
        answerText.textContent = "Could not reach the game server.";
    }
}

async function answerAIQuestion(answer) {
    if (!versus || !versus.ai_question) return;

    const questionText = versus.ai_question;
    aiAnswerYes.disabled = true;
    aiAnswerNo.disabled = true;

    try {
        const response = await fetch("/api/versus/answer", {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({answer})
        });
        const result = await response.json();

        if (!response.ok) {
            answerText.textContent =
                result.error || "Could not send your answer.";
            return;
        }

        questionHistory.push({question: questionText, answer, ai: true});
        renderHistory();

        versus = result.state;
        updateBoardControls();
        renderVersus();
        answerText.textContent = "Your turn. Ask a question!";
        questionInput.focus();
    } catch (error) {
        answerText.textContent = "Could not reach the game server.";
    } finally {
        aiAnswerYes.disabled = false;
        aiAnswerNo.disabled = false;
    }
}

versusButton.addEventListener("click", toggleVersusPicking);
aiAnswerYes.addEventListener("click", () => answerAIQuestion(true));
aiAnswerNo.addEventListener("click", () => answerAIQuestion(false));
difficultySlider.addEventListener("input", () => {
    difficultyValue.textContent = difficultySlider.value;
});

document.getElementById("restart-button")
    .addEventListener("click", restartGame);

document.getElementById("play-again-button")
    .addEventListener("click", restartGame);

generateBoardButton.addEventListener("click", generateCategoryBoard);
loadBoardButton.addEventListener("click", loadSavedBoard);
deleteBoardButton.addEventListener("click", deleteSavedBoard);
savedBoardSelect.addEventListener("change", () => {
    loadBoardButton.disabled = !savedBoardSelect.value;
    deleteBoardButton.disabled = !savedBoardSelect.value;
});
categoryInput.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.defaultPrevented
            && !generateBoardButton.disabled) {
        generateCategoryBoard();
    }
});

document.querySelectorAll(".example-question")
    .forEach(button => {
        button.addEventListener("click", () => {
            if (gameOver) return;

            questionInput.value = button.textContent.trim();
            hideFeedback();
            questionInput.focus();
        });
    });

askAIButton.addEventListener("click", askAIQuestion);

questionInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();

        if (!askAIButton.disabled) {
            askAIQuestion();
        }
    }
});

autoEliminateToggle.addEventListener(
    "change",
    changeEliminationMode
);

guessModeButton.addEventListener(
    "click",
    toggleGuessMode
);

renderHistory();

loadGame().then(() => refreshSavedBoards()).catch(() => {
    answerText.textContent =
        "Unable to load the game. Check the Flask server.";
});
