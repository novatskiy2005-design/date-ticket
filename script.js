const openButton = document.querySelector("#openButton");
const message = document.querySelector("#message");

openButton.addEventListener("click", function () {
    message.classList.add("open");
    openButton.textContent = "Посланието е отворено ❤️";
    openButton.disabled = true;
});
const nextButton = document.querySelector("#nextButton");
const welcomeScreen = document.querySelector("#welcomeScreen");
const questionsScreen = document.querySelector("#questionsScreen");
const question4Dialog = document.querySelector("#question4Dialog");
const confirmationScreen = document.querySelector("#confirmationScreen");
const eventInfoScreen = document.querySelector("#eventInfoScreen");
const continuationScreen = document.querySelector("#continuationScreen");
const detailsHeading = document.querySelector("#detailsHeading");
const dateDetails = document.querySelector("#dateDetails");
const foodDetails = document.querySelector("#foodDetails");
const drinksDetails = document.querySelector("#drinksDetails");
const wishesDetails = document.querySelector("#wishesDetails");
const foodNextButton = document.querySelector("#foodNextButton");
const drinksNextButton = document.querySelector("#drinksNextButton");
const detailsIntroDialog = document.querySelector("#detailsIntroDialog");
const ticketScreen = document.querySelector("#ticketScreen");
const catPictures = document.querySelector("#catPictures");
const detailCatPictures = document.querySelector("#detailCatPictures");
let savedTicketAnswers = [];
const responseHistory = [];
let noButtonWasClicked = false;
let chosenDate = "";
let kissDecision = "";
let gifReaction = "";
let detailsStage = 0;

function recordResponse(question, answer, details = {}) {
    responseHistory.push({ question, answer, ...details });
}

function advanceDetailsStage(stage) {
    if (stage <= detailsStage || stage > 3) return;
    detailsStage = stage;
    const headings = [
        "Кога искаш да се видим? 📅",
        "Билярдът и разговорите могат да изморят — ще трябва да хапнем нещо... 🍽️",
        "Не искаме да ожаднеем, нали... 🥤",
        "Дано не сме забравили нещо 🤔"
    ];
    const sections = [dateDetails, foodDetails, drinksDetails, wishesDetails];
    const previousSection = sections[stage - 1];
    const nextSection = sections[stage];

    previousSection.open = false;
    nextSection.hidden = false;
    nextSection.open = true;
    detailsHeading.classList.add("is-changing");
    window.setTimeout(function () {
        detailsHeading.textContent = headings[stage];
        detailsHeading.classList.remove("is-changing");
    }, 240);
    updateDetailsProgress();
}

function updateDetailsProgress() {
    const foodAnswer = normalizedChoice(ownFoodInput);
    const drinkAnswer = normalizedChoice(ownDrinkInput);
    const foodReady = ownFoodCheckbox.checked
        && Boolean(ownFoodInput.value.trim())
        && !delegationPattern.test(foodAnswer);
    const selectedDrinks = getSelectedDrinks();
    const drinksReady = selectedDrinks.length >= 1
        && selectedDrinks.length <= 3
        && (!ownDrinkCheckbox.checked || (Boolean(ownDrinkInput.value.trim())
            && !delegationPattern.test(drinkAnswer)));
    const wishesReady = wishesCheckbox.checked && Boolean(wishesInput.value.trim());

    if (detailsStage === 1 && ownFoodCheckbox.checked && ownFoodInput.value.trim()) {
        foodFeedback.textContent = delegationPattern.test(foodAnswer)
            ? "Посочи конкретен избор за храна, не оставяй избора на мен."
            : "";
    }
    if (detailsStage === 2 && ownDrinkCheckbox.checked && ownDrinkInput.value.trim()) {
        drinkFeedback.textContent = delegationPattern.test(drinkAnswer)
            ? "Посочи конкретна напитка, не оставяй избора на мен."
            : "";
    }

    foodNextButton.hidden = detailsStage !== 1 || !foodReady;
    drinksNextButton.hidden = detailsStage !== 2 || !drinksReady;
    document.querySelector("#ticketButton").hidden = detailsStage !== 3 || !wishesReady;
}

function formatOwnerReport(report) {
    const responseLines = report.responses.map((entry, index) => {
        const correctness = typeof entry.correct === "boolean"
            ? ` [${entry.correct ? "вярно" : "грешно"}]`
            : "";
        const selection = typeof entry.selected === "boolean"
            ? ` [${entry.selected ? "избрано" : "премахнато"}]`
            : "";
        return `${index + 1}. ${entry.question}: ${entry.answer}${correctness}${selection}`;
    });
    const finalLines = report.finalAnswers.map(([question, answer, details]) => {
        const correctness = details && typeof details.correct === "boolean"
            ? ` [${details.correct ? "вярно" : "грешно"}]`
            : "";
        return `• ${question}: ${answer || "—"}${correctness}`;
    });

    return [
        "Пълен отчет Date Ticket",
        "",
        "Отговори по реда на постъпването им:",
        ...(responseLines.length ? responseLines : ["Няма записани отговори."]),
        "",
        "Окончателни отговори:",
        ...finalLines
    ].join("\n");
}

async function sendOwnerReportByEmail(report) {
    const status = document.querySelector("#emailStatus");
    const retryButton = document.querySelector("#retryEmailButton");
    const config = window.DATE_TICKET_EMAILJS || {};
    if (!config.publicKey || !config.serviceId || !config.templateId || !window.emailjs) {
        status.hidden = false;
        status.textContent = "Имейлът не е изпратен: EmailJS не се зареди или настройките му са непълни.";
        retryButton.hidden = true;
        return false;
    }

    status.hidden = false;
    status.textContent = "Изпращам пълния отчет по имейл…";
    retryButton.hidden = true;
    try {
        await window.emailjs.send(
            config.serviceId,
            config.templateId,
            {
                subject: "Пълен отчет Date Ticket",
                message: formatOwnerReport(report),
                responses_json: JSON.stringify(report)
            },
            { publicKey: config.publicKey }
        );
        status.hidden = true;
        return true;
    } catch (error) {
        console.error("Неуспешно изпращане на пълния отчет чрез EmailJS.", error);
        status.textContent = `Имейлът не беше изпратен: ${error?.text || error?.message || "грешка в EmailJS"}`;
        retryButton.hidden = false;
        return false;
    }
}

function loadPdfScript(src) {
    return new Promise(function (resolve, reject) {
        const script = document.createElement("script");
        script.src = src;
        script.async = true;
        script.onload = resolve;
        script.onerror = function () {
            script.remove();
            reject(new Error(`Неуспешно зареждане на ${src}`));
        };
        document.head.append(script);
    });
}

async function ensurePdfLibraries() {
    if (typeof window.html2canvas === "function" && window.jspdf?.jsPDF) return;
    await loadPdfScript("https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js");
    await loadPdfScript("https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js");
    if (typeof window.html2canvas !== "function" || !window.jspdf?.jsPDF) {
        throw new Error("PDF библиотеките не са налични");
    }
}

async function downloadGuestTicket() {
    const status = document.querySelector("#downloadTicketStatus");
    const button = document.querySelector("#downloadTicketButton");
    if (typeof window.html2canvas !== "function" || !window.jspdf?.jsPDF) {
        button.disabled = true;
        status.hidden = false;
        status.textContent = "Зареждам PDF генератора…";
        try {
            await ensurePdfLibraries();
        } catch (error) {
            console.error("Неуспешно зареждане на PDF библиотеките.", error);
            status.textContent = `PDF генераторът не се зареди (${error?.message || "грешка при зареждане"}). Провери интернет връзката и опитай отново.`;
            button.disabled = false;
            return;
        }
        button.disabled = false;
    }

    const escapeHtml = (value) => String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\"/g, "&quot;")
        .replace(/'/g, "&#39;");
    const dateAnswer = savedTicketAnswers.find(([question]) => question === "Точна дата на срещата")?.[1] || "";
    const wishesAnswer = savedTicketAnswers.find(([question]) => question === "Пожелания")?.[1] || "Нямаш добавени пожелания.";
    const answerMarkup = savedTicketAnswers
        .filter(([question]) => question !== "Точна дата на срещата" && question !== "Пожелания")
        .map(([question, answer]) => `<p><strong>${escapeHtml(question)}</strong><br>${escapeHtml(answer).replace(/\n/g, "<br>")}</p>`)
        .join("\n");
    const style = document.createElement("style");
    style.textContent = `
        .ticket-pdf,.ticket-pdf *{box-sizing:border-box}
        .ticket-pdf-overlay{position:fixed;inset:0;z-index:10000;display:grid;place-items:center;overflow:auto;padding:20px;background:rgba(72,43,58,.55)}
        .ticket-pdf{width:680px;padding:24px;background:#f8edf1;color:#49343c;font-family:Georgia,"Times New Roman",serif}
        .ticket-pdf-card{background:#fffafc;border:2px solid #e8cbd8;border-radius:18px;overflow:hidden}
        .ticket-pdf-header{text-align:center;padding:30px 20px;background:#e8cbd8}
        .ticket-pdf-eyebrow{font-size:12px;letter-spacing:2px;color:#79546a}
        .ticket-pdf-header h1{margin:14px 0 6px;font-size:28px;font-weight:normal;color:#70475b}
        .ticket-pdf-header p{margin:0;color:#79546a}
        .ticket-pdf-content{padding:28px}
        .ticket-pdf-content p{line-height:1.7}
        .ticket-pdf-details{margin:24px 0;padding:18px 0;border-top:1px dashed #d8b7c8;border-bottom:1px dashed #d8b7c8;break-inside:avoid}
        .ticket-pdf-label{margin-top:16px;font-size:12px;letter-spacing:1px;color:#b17b91}
        .ticket-pdf-value{margin-top:6px;font-size:19px;color:#70475b}
        .ticket-pdf-answers,.ticket-pdf-wishes{padding:14px 18px;border-radius:12px;background:#f8edf1;line-height:1.7;overflow-wrap:anywhere}
        .ticket-pdf-answers p{margin:8px 0;break-inside:avoid}
        .ticket-pdf-mood{text-align:center;margin:26px 0 8px}
        .ticket-pdf-hearts{text-align:center;font-size:23px;margin:18px}
    `;
    document.head.append(style);
    const overlay = document.createElement("div");
    overlay.className = "ticket-pdf-overlay";
    const container = document.createElement("div");
    container.className = "ticket-pdf";
    container.innerHTML = `
        <article class="ticket-pdf-card">
            <header class="ticket-pdf-header"><div class="ticket-pdf-eyebrow">ЕДНО МАЛКО ПОСЛАНИЕ</div><h1>Твоят билет 🎟️</h1><p>Една вечер, малко състезателен дух и добро настроение ❤️</p></header>
            <main class="ticket-pdf-content">
                <div class="ticket-pdf-eyebrow">СПЕЦИАЛНА ПОКАНА</div><h2 style="text-align:center;font-weight:normal;color:#70475b">Билет за двама 💌</h2>
                <p>Здравей, Били! 😊</p><p>Ето го и твоето малко напомняне за една вечер, която се надявам да бъде забавна и приятна за нас двамата.</p>
                <section class="ticket-pdf-details"><div class="ticket-pdf-label">КОНЦЕПЦИЯ</div><div class="ticket-pdf-value">Вечер на билярд 🎱</div><div class="ticket-pdf-label">ИЗБРАНА ДАТА</div><div class="ticket-pdf-value">${escapeHtml(dateAnswer)}</div><div class="ticket-pdf-label">СПЕЦИАЛЕН ГОСТ</div><div class="ticket-pdf-value">Били ❤️</div></section>
                <h3 style="font-weight:normal;color:#7d4d65">Твоите отговори 💌</h3><div class="ticket-pdf-answers">${answerMarkup}</div>
                <h3 style="font-weight:normal;color:#7d4d65;margin-top:24px">Твоите пожелания ✨</h3><div class="ticket-pdf-wishes">${escapeHtml(wishesAnswer).replace(/\n/g, "<br>")}</div>
                <p class="ticket-pdf-mood">Задължително вземи със себе си добро настроение — така вечерта ще бъде страхотна 😁</p><p class="ticket-pdf-hearts">❤️ 🎱 🐱 ❤️</p>
            </main>
        </article>`;
    overlay.append(container);
    document.body.append(overlay);
    button.disabled = true;
    status.hidden = false;
    status.textContent = "Подготвям PDF билета…";
    try {
        await document.fonts.ready;
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const canvas = await window.html2canvas(container, {
            scale: 2,
            useCORS: true,
            backgroundColor: "#f8edf1",
            logging: false
        });
        if (!canvas.width || !canvas.height) throw new Error("PDF canvas is empty");
        const context = canvas.getContext("2d");
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
        const background = [pixels[0], pixels[1], pixels[2]];
        let hasTicketContent = false;
        for (let y = 0; y < canvas.height && !hasTicketContent; y += Math.max(1, Math.floor(canvas.height / 40))) {
            for (let x = 0; x < canvas.width; x += Math.max(1, Math.floor(canvas.width / 40))) {
                const index = (y * canvas.width + x) * 4;
                if (Math.abs(pixels[index] - background[0]) > 18
                    || Math.abs(pixels[index + 1] - background[1]) > 18
                    || Math.abs(pixels[index + 2] - background[2]) > 18) {
                    hasTicketContent = true;
                    break;
                }
            }
        }
        if (!hasTicketContent) throw new Error("PDF canvas contains no ticket content");

        const pdf = new window.jspdf.jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
        const pageWidth = pdf.internal.pageSize.getWidth();
        const pageHeight = pdf.internal.pageSize.getHeight();
        const pageMargin = 8;
        const fitScale = Math.min(
            (pageWidth - pageMargin * 2) / canvas.width,
            (pageHeight - pageMargin * 2) / canvas.height
        );
        const imageWidth = canvas.width * fitScale;
        const imageHeight = canvas.height * fitScale;
        const imageX = (pageWidth - imageWidth) / 2;
        const imageY = (pageHeight - imageHeight) / 2;
        pdf.addImage(canvas.toDataURL("image/jpeg", 0.98), "JPEG", imageX, imageY, imageWidth, imageHeight, undefined, "FAST");
        pdf.save("bilet-za-dvama.pdf");
        status.textContent = "PDF билетът е изтеглен ✅";
    } catch (error) {
        console.error("Неуспешно създаване на PDF билета.", error);
        status.textContent = "PDF файлът не се създаде. Провери интернет връзката и опитай отново.";
    } finally {
        overlay.remove();
        style.remove();
        button.disabled = false;
    }
}

function transitionScreens(currentScreen, nextScreen, onStart) {
    nextScreen.hidden = false;
    nextScreen.classList.add("screen-entering");
    nextScreen.getBoundingClientRect();
    requestAnimationFrame(function () {
        nextScreen.classList.add("screen-visible");
        currentScreen.classList.add("screen-exiting");
    });
    if (onStart) onStart();

    window.setTimeout(function () {
        currentScreen.hidden = true;
        currentScreen.classList.remove("screen-exiting");
        nextScreen.classList.remove("screen-entering", "screen-visible");
    }, 700);
}

function typeText(element, text, delay = 24) {
    return new Promise(function (resolve) {
        let index = 0;
        function typeNextCharacter() {
            if (index >= text.length) {
                resolve();
                return;
            }
            element.textContent += text[index];
            index += 1;
            window.setTimeout(typeNextCharacter, delay);
        }
        typeNextCharacter();
    });
}

async function typeTicketAnswers() {
    const ticketAnswersMail = document.querySelector("#ticketAnswersMail");
    const ticketAnswersCenter = document.querySelector("#ticketAnswersCenter");
    ticketAnswersMail.replaceChildren();
    ticketAnswersCenter.replaceChildren();

    for (const [question, answer] of savedTicketAnswers) {
        const labelMail = document.createElement("dt");
        const valueMail = document.createElement("dd");
        const labelCenter = document.createElement("dt");
        const valueCenter = document.createElement("dd");
        ticketAnswersMail.append(labelMail, valueMail);
        ticketAnswersCenter.append(labelCenter, valueCenter);
        await Promise.all([
            typeText(labelMail, question),
            typeText(labelCenter, question)
        ]);
        await Promise.all([
            typeText(valueMail, answer),
            typeText(valueCenter, answer)
        ]);
    }

    animatePrintedTickets();
}

function animatePrintedTickets() {
    const stage = document.querySelector("#ticketStage");
    const mailTicket = document.querySelector(".ticket-copy--mail");
    const centerTicket = document.querySelector(".ticket-copy--center");
    const envelope = document.querySelector("#ticketEnvelope");
    const stageBounds = stage.getBoundingClientRect();
    const mailBounds = mailTicket.getBoundingClientRect();
    const centerBounds = centerTicket.getBoundingClientRect();
    const centerX = stageBounds.left + stageBounds.width / 2;
    const centerY = stageBounds.top + stageBounds.height / 2;
    const centerShiftX = centerX - (centerBounds.left + centerBounds.width / 2);
    const centerShiftY = centerY - (centerBounds.top + centerBounds.height / 2);
    const mailShiftX = centerX - (mailBounds.left + mailBounds.width / 2);
    const mailShiftY = centerY - (mailBounds.top + mailBounds.height / 2);

    stage.classList.add("tickets-in-motion");
    centerTicket.animate([
        { transform: "translate(0, 0) scale(1)", offset: 0 },
        { transform: `translate(${centerShiftX}px, ${centerShiftY}px) scale(1.02)`, offset: 1 }
    ], {
        duration: 1500,
        delay: 250,
        easing: "cubic-bezier(0.2, 0.75, 0.25, 1)",
        fill: "forwards"
    });

    mailTicket.animate([
        { transform: "translate(0, 0) rotate(0deg) rotateY(0deg) scale(1)", opacity: 1, offset: 0 },
        { transform: `translate(${mailShiftX * 0.45}px, ${mailShiftY * 0.45 - 25}px) rotate(-5deg) rotateY(15deg) scale(0.92)`, opacity: 1, offset: 0.35 },
        { transform: `translate(${mailShiftX}px, ${mailShiftY}px) rotate(-8deg) rotateY(72deg) scale(0.72)`, opacity: 1, offset: 0.64 },
        { transform: `translate(${mailShiftX}px, ${mailShiftY}px) rotate(-8deg) rotateY(90deg) scale(0.18)`, opacity: 0.2, offset: 0.78 },
        { transform: `translate(${mailShiftX + 150}px, ${mailShiftY - 240}px) rotate(24deg) rotateY(100deg) scale(0.05)`, opacity: 0, offset: 1 }
    ], {
        duration: 2300,
        delay: 150,
        easing: "cubic-bezier(0.2, 0.75, 0.25, 1)",
        fill: "forwards"
    });

    envelope.animate([
        { transform: "translate(-50%, -50%) scale(0.5) rotate(-8deg)", opacity: 0, offset: 0 },
        { transform: "translate(-50%, -50%) scale(1) rotate(0deg)", opacity: 1, offset: 0.28 },
        { transform: "translate(-50%, -50%) scale(1) rotate(0deg)", opacity: 1, offset: 0.62 },
        { transform: "translate(calc(-50% + 170px), calc(-50% - 240px)) scale(0.48) rotate(24deg)", opacity: 0, offset: 1 }
    ], {
        duration: 2600,
        delay: 600,
        easing: "cubic-bezier(0.2, 0.75, 0.25, 1)",
        fill: "forwards"
    });
}

nextButton.addEventListener("click", function () {
    catPictures.hidden = false;
    transitionScreens(welcomeScreen, questionsScreen, function () {
        document.body.classList.add("questions-mode");
    });
});

const questionsNextButton = document.querySelector("#questionsNextButton");

questionsNextButton.addEventListener("click", function () {
    question4Dialog.showModal();
});

const eyeColor = document.querySelector("#eyeColor");
const answerFeedback = document.querySelector("#answerFeedback");

eyeColor.addEventListener("change", function () {
    recordResponse("Цвят на очите", eyeColor.value, { correct: eyeColor.value === "кафяви" });
    if (eyeColor.value === "кафяви") {
        answerFeedback.textContent = "На първия от двата въпроса отговори правилно 😊";
        answerFeedback.dataset.correct = "true";
    } else {
        answerFeedback.textContent = "Не съвсем 😊 Опитай отново!";
        answerFeedback.dataset.correct = "false";
    }
});

const dateActions = document.querySelector("#dateActions");
const noButton = document.querySelector("#noButton");
const yesButton = document.querySelector("#yesButton");
const dateFeedback = document.querySelector("#dateFeedback");
const calendarFeedback = document.querySelector("#calendarFeedback");
const noDialog = document.querySelector("#noDialog");
let noMoves = 0;
let noButtonIsMoving = false;
function updateQuestionProgress() {
    const favoriteColor = document.querySelector("#favoriteColor").value.trim();
    const idealEvening = document.querySelector("#idealEvening").value.trim();
    questionsNextButton.disabled = !favoriteColor || eyeColor.value !== "кафяви" || !idealEvening;
}

const calendarGrid = document.querySelector("#calendarGrid");
const calendarMonthLabel = document.querySelector("#calendarMonth");
const selectedDateLabel = document.querySelector("#selectedDate");
const previousMonthButton = document.querySelector("#previousMonth");
const nextMonthButton = document.querySelector("#nextMonth");
const calendarStart = new Date(2026, 11, 1);
const calendarEnd = new Date(2027, 0, 1);
let displayedMonth = new Date(calendarStart);

// Add unavailable dates here as YYYY-MM-DD values when the blocked dates are chosen.
const unavailableDates = new Set([
    "2026-12-01",
    "2026-12-02",
    "2026-12-03",
    "2026-12-04",
    "2026-12-05",
    "2026-12-06",
    "2026-12-07",
    "2026-12-08",
    "2026-12-09",
    "2026-12-10",
    "2026-12-11",
    "2026-12-12",
    "2026-12-13",
    "2026-12-14",
    "2026-12-15",
    "2026-12-16",
    "2026-12-17",
    "2026-12-24",
    "2026-12-25",
    "2026-12-26",
    "2026-12-27",
    "2026-12-31",
    "2027-01-15"
]);

function dateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function renderCalendar() {
    const year = displayedMonth.getFullYear();
    const month = displayedMonth.getMonth();
    const dateFormat = new Intl.DateTimeFormat("bg-BG", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });
    calendarMonthLabel.textContent = new Intl.DateTimeFormat("bg-BG", {
        month: "long",
        year: "numeric"
    }).format(displayedMonth);
    calendarGrid.replaceChildren();

    const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    for (let blank = 0; blank < firstWeekday; blank += 1) {
        const emptyCell = document.createElement("span");
        emptyCell.className = "calendar-empty";
        emptyCell.setAttribute("aria-hidden", "true");
        calendarGrid.append(emptyCell);
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    for (let day = 1; day <= daysInMonth; day += 1) {
        const date = new Date(year, month, day);
        const key = dateKey(date);
        const dayButton = document.createElement("button");
        dayButton.type = "button";
        dayButton.className = "calendar-day";
        dayButton.textContent = String(day);
        dayButton.setAttribute("aria-label", dateFormat.format(date));
        dayButton.setAttribute("aria-pressed", String(key === chosenDate));
        dayButton.disabled = date < today || unavailableDates.has(key);
        if (key === chosenDate) dayButton.classList.add("is-selected");
        dayButton.addEventListener("click", function () {
            chosenDate = key;
            selectedDateLabel.textContent = `Избрана дата: ${dateFormat.format(date)}.`;
            calendarFeedback.textContent = "";
            recordResponse("Дата на срещата", dateFormat.format(date));
            renderCalendar();
            advanceDetailsStage(1);
        });
        calendarGrid.append(dayButton);
    }

    previousMonthButton.disabled = year === calendarStart.getFullYear() && month === calendarStart.getMonth();
    nextMonthButton.disabled = year === calendarEnd.getFullYear() && month === calendarEnd.getMonth();
}

previousMonthButton.addEventListener("click", function () {
    displayedMonth = new Date(displayedMonth.getFullYear(), displayedMonth.getMonth() - 1, 1);
    renderCalendar();
});

nextMonthButton.addEventListener("click", function () {
    displayedMonth = new Date(displayedMonth.getFullYear(), displayedMonth.getMonth() + 1, 1);
    renderCalendar();
});

renderCalendar();

const drinkInputs = Array.from(document.querySelectorAll('input[name="drinkChoice"]'));
const ownDrinkCheckbox = document.querySelector("#ownDrinkCheckbox");
const ownDrinkInput = document.querySelector("#ownDrinkInput");
const drinkCount = document.querySelector("#drinkCount");
const drinkFeedback = document.querySelector("#drinkFeedback");
const drinkSelectionFeedback = document.querySelector("#drinkSelectionFeedback");
const ownFoodCheckbox = document.querySelector("#ownFoodCheckbox");
const ownFoodInput = document.querySelector("#ownFoodInput");
const foodFeedback = document.querySelector("#foodFeedback");
const wishesCheckbox = document.querySelector("#wishesCheckbox");
const wishesInput = document.querySelector("#wishesInput");
const wishesFeedback = document.querySelector("#wishesFeedback");
const foodFallbackNote = document.querySelector("#foodFallbackNote");
const drinkFallbackNote = document.querySelector("#drinkFallbackNote");
const delegationPattern = /(?:по\s+(?:твоя|твой|твоето)\s+(?:избор|преценка|вкус|решение)|(?:избери|реши)\s+ти|ти\s+(?:избери|реши|избираш|решаваш)|(?:ти|сама)\s+(?:ще\s+)?(?:избереш|решиш)|можеш\s+сама\s+да\s+(?:избереш|решиш)|както\s+(?:искаш|решиш|ти\s+е\s+удобно)|каквото\s+(?:искаш|избереш|решиш)|който\s+и\s+да\s+е|която\s+и\s+да\s+е|което\s+и\s+да\s+е|които\s+и\s+да\s+са|изненадай\s+ме|няма\s+значение|все\s+едно\s+ми\s+е|без\s+значение|не\s+знам\s+какво|нямам\s+предпочитания|разчитам\s+на\s+теб|по\s+твой\s+вкус)/iu;
const refusalPattern = /(?:^|[^\p{L}])(?:не|няма|нищо|никога|не\s+(?:искам|желая|пия|ям|ще\s+пия|ще\s+ям)|нежел\p{L}*|неиска\p{L}*|непия|неям|отказ\p{L}*|пропуск\p{L}*|пас\p{L}*|въздърж\p{L}*|без\s+(?:храна|напитка|напитки|алкохол)|не\s+пия\s+алкохол)(?=$|[^\p{L}])/iu;

function normalizedChoice(input) {
    return input.value.normalize("NFKC").toLocaleLowerCase("bg").replace(/\s+/g, " ");
}

function isRefusalChoice(input) {
    const answer = normalizedChoice(input);
    return !delegationPattern.test(answer) && refusalPattern.test(answer);
}

function updateFallbackNotes() {
    foodFallbackNote.hidden = !ownFoodCheckbox.checked || !isRefusalChoice(ownFoodInput);
    drinkFallbackNote.hidden = !ownDrinkCheckbox.checked || !isRefusalChoice(ownDrinkInput);
}

function validateCustomChoice(input, feedback, itemName) {
    const answer = normalizedChoice(input);
    if (delegationPattern.test(answer)) {
        updateFallbackNotes();
        feedback.textContent = `Посочи конкретен избор за ${itemName}, не оставяй избора на мен.`;
        return false;
    }
    if (refusalPattern.test(answer)) {
        feedback.textContent = "";
        updateFallbackNotes();
        return true;
    }
    feedback.textContent = "";
    updateFallbackNotes();
    return true;
}

function selectedDrinkCount() {
    return drinkInputs.filter((input) => input.checked).length + Number(ownDrinkCheckbox.checked);
}

function updateDrinkCount(changedInput) {
    if (changedInput.checked && selectedDrinkCount() > 3) {
        changedInput.checked = false;
        drinkFeedback.textContent = "Можеш да избереш най-много три предложения.";
    } else {
        drinkFeedback.textContent = "";
    }
    ownDrinkInput.disabled = !ownDrinkCheckbox.checked;
    drinkCount.textContent = `Избрани: ${selectedDrinkCount()} от 3`;
}

for (const input of drinkInputs) {
    input.addEventListener("change", function () {
        updateDrinkCount(input);
    recordResponse("Избор на напитка", input.value, { selected: input.checked });
        updateDetailsProgress();
    });
}

ownDrinkCheckbox.addEventListener("change", function () {
    updateDrinkCount(ownDrinkCheckbox);
    recordResponse("Отбелязан собствен избор за напитка", ownDrinkCheckbox.checked ? "Да" : "Не");
    updateDetailsProgress();
});

ownDrinkInput.addEventListener("change", function () {
    recordResponse("Собствен избор за напитка", ownDrinkInput.value.trim());
    updateDetailsProgress();
});

function getSelectedDrinks() {
    const choices = drinkInputs.filter((input) => input.checked).map((input) => input.value);
    if (ownDrinkCheckbox.checked) {
        choices.push(isRefusalChoice(ownDrinkInput) ? "По моя преценка (отказ от напитки)" : ownDrinkInput.value.trim());
    }
    return choices;
}

function validateDrinkChoices() {
    const choices = getSelectedDrinks();
    if (choices.length < 1 || choices.length > 3) {
        drinkSelectionFeedback.textContent = "Избери от едно до три предложения от менюто.";
        return false;
    }
    if (ownDrinkCheckbox.checked && !ownDrinkInput.value.trim()) {
        drinkSelectionFeedback.textContent = "Напиши своя вариант за напитка.";
        return false;
    }

    return !ownDrinkCheckbox.checked || validateCustomChoice(ownDrinkInput, drinkSelectionFeedback, "напитка");
}

ownFoodCheckbox.addEventListener("change", function () {
    ownFoodInput.disabled = !ownFoodCheckbox.checked;
    foodFeedback.textContent = "";
    updateFallbackNotes();
    recordResponse("Отбелязан собствен избор за храна", ownFoodCheckbox.checked ? "Да" : "Не");
    updateDetailsProgress();
});

ownFoodInput.addEventListener("input", function () {
    updateFallbackNotes();
    updateDetailsProgress();
});
ownFoodInput.addEventListener("change", function () {
    recordResponse("Собствен избор за храна", ownFoodInput.value.trim());
    updateDetailsProgress();
});
ownDrinkInput.addEventListener("input", function () {
    updateFallbackNotes();
    updateDetailsProgress();
});
ownDrinkCheckbox.addEventListener("change", updateFallbackNotes);

function validateFoodChoice() {
    if (!ownFoodCheckbox.checked || !ownFoodInput.value.trim()) {
        foodFeedback.textContent = "Отбележи собствен избор и напиши какво би искала да хапнеш.";
        return false;
    }
    return validateCustomChoice(ownFoodInput, foodFeedback, "храна");
}

wishesCheckbox.addEventListener("change", function () {
    wishesInput.disabled = !wishesCheckbox.checked;
    wishesFeedback.textContent = "";
    recordResponse("Отбелязан отговор за пожеланията", wishesCheckbox.checked ? "Да" : "Не");
    updateDetailsProgress();
});

wishesInput.addEventListener("change", function () {
    recordResponse("Пожелания", wishesInput.value.trim());
    updateDetailsProgress();
});

wishesInput.addEventListener("input", updateDetailsProgress);

function validateWishes() {
    if (!wishesCheckbox.checked || !wishesInput.value.trim()) {
        wishesFeedback.textContent = "Отговори за пожеланията. Ако нямаш, напиши го.";
        return false;
    }
    wishesFeedback.textContent = "";
    return true;
}

document.querySelector("#favoriteColor").addEventListener("input", updateQuestionProgress);
document.querySelector("#idealEvening").addEventListener("input", updateQuestionProgress);
document.querySelector("#favoriteColor").addEventListener("change", function () {
    recordResponse("Любим цвят", this.value.trim());
});
document.querySelector("#idealEvening").addEventListener("change", function () {
    recordResponse("Идеална вечер", this.value.trim());
});
eyeColor.addEventListener("change", updateQuestionProgress);
updateQuestionProgress();

noButton.addEventListener("pointerenter", function (event) {
    if (noMoves >= 5 || noButtonIsMoving) return;

    noButtonIsMoving = true;
    noMoves += 1;
    const bounds = dateActions.getBoundingClientRect();
    const pointerX = event.clientX - bounds.left;
    const maxX = bounds.width - noButton.offsetWidth;
    const distanceToLeft = Math.abs(pointerX - noButton.offsetWidth / 2);
    const distanceToRight = Math.abs(pointerX - (maxX + noButton.offsetWidth / 2));
    noButton.style.left = `${distanceToLeft > distanceToRight ? 0 : maxX}px`;
    noButton.style.transform = "none";
});

noButton.addEventListener("transitionend", function (event) {
    if (event.propertyName === "left") noButtonIsMoving = false;
});

noButton.addEventListener("click", function () {
    noButtonWasClicked = true;
    recordResponse("Съгласие за среща", "Не (натиснат е бутонът „Не“)");
    noButton.hidden = true;
    noDialog.showModal();
});

yesButton.addEventListener("click", function () {
    recordResponse("Съгласие за среща", "Да ❤️");
    question4Dialog.close();
    catPictures.classList.add("cats-leaving");
    transitionScreens(questionsScreen, confirmationScreen, function () {
        document.body.classList.remove("questions-mode");
        document.body.classList.add("confirmation-mode");
    });
    window.setTimeout(function () {
        catPictures.hidden = true;
        catPictures.classList.remove("cats-leaving");
    }, 700);
});

document.querySelectorAll(".reaction-button").forEach(function (button) {
    button.addEventListener("click", function () {
        gifReaction = button.dataset.reaction;
        document.querySelectorAll(".reaction-button").forEach(function (reactionButton) {
            reactionButton.setAttribute("aria-pressed", String(reactionButton === button));
        });
        recordResponse("Реакция на GIF", gifReaction);
    });
});

const moreReactionsButton = document.querySelector("#moreReactionsButton");
const moreReactionsPanel = document.querySelector("#moreReactionsPanel");

moreReactionsButton.addEventListener("click", function () {
    const isExpanded = moreReactionsButton.getAttribute("aria-expanded") === "true";
    moreReactionsButton.setAttribute("aria-expanded", String(!isExpanded));
    moreReactionsPanel.hidden = isExpanded;
});

moreReactionsPanel.addEventListener("click", function (event) {
    if (event.target.closest(".reaction-button")) {
        moreReactionsPanel.hidden = true;
        moreReactionsButton.setAttribute("aria-expanded", "false");
    }
});

document.querySelector("#detailsButton").addEventListener("click", function () {
    transitionScreens(confirmationScreen, eventInfoScreen);
});

document.querySelector("#continueButton").addEventListener("click", function () {
    detailCatPictures.hidden = false;
    transitionScreens(eventInfoScreen, continuationScreen);
    window.setTimeout(function () {
        detailsIntroDialog.showModal();
    }, 720);
});

document.querySelector("#startDetailsButton").addEventListener("click", function () {
    detailsIntroDialog.close();
});

foodNextButton.addEventListener("click", function () {
    if (validateFoodChoice()) advanceDetailsStage(2);
});

drinksNextButton.addEventListener("click", function () {
    if (validateDrinkChoices()) advanceDetailsStage(3);
});

document.querySelector("#ticketButton").addEventListener("click", function () {
    if (!chosenDate) {
        calendarFeedback.textContent = "Избери дата за срещата от календара.";
        document.querySelector("#dateDetails").open = true;
        calendarFeedback.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
    }
    if (!validateFoodChoice()) {
        document.querySelector("#foodDetails").open = true;
        foodFeedback.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
    }
    if (!validateDrinkChoices()) {
        document.querySelector("#drinksDetails").open = true;
        drinkSelectionFeedback.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
    }
    if (!validateWishes()) {
        document.querySelector("#wishesDetails").open = true;
        wishesFeedback.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
    }

    document.querySelector("#kissDialog").showModal();
});

function burstKissParticles(button, answer) {
    const layer = document.querySelector("#kissParticleLayer");
    const dialogBounds = document.querySelector("#kissDialog").getBoundingClientRect();
    const buttonBounds = button.getBoundingClientRect();
    const originX = buttonBounds.left + buttonBounds.width / 2 - dialogBounds.left;
    const originY = buttonBounds.top + buttonBounds.height / 2 - dialogBounds.top;
    const emojis = answer === "Целувки" ? ["❤️", "💕", "💖", "🥰"] : ["😢", "😭", "🥺", "😿"];

    for (let index = 0; index < 24; index += 1) {
        const particle = document.createElement("span");
        particle.className = "kiss-particle";
        particle.textContent = emojis[Math.floor(Math.random() * emojis.length)];
        particle.style.left = `${originX}px`;
        particle.style.top = `${originY}px`;
        layer.append(particle);

        const driftX = Math.random() * 240 - 120;
        const fallY = 100 + Math.random() * 210;
        const spin = Math.random() * 1000 - 500;
        const duration = 1000 + Math.random() * 800;
        const animation = particle.animate([
            { transform: "translate(-50%, -50%) scale(0.35) rotate(0deg)", opacity: 0 },
            { transform: `translate(calc(-50% + ${driftX * 0.25}px), calc(-50% + ${fallY * 0.2}px)) scale(1) rotate(${spin * 0.25}deg)`, opacity: 1, offset: 0.2 },
            { transform: `translate(calc(-50% + ${driftX}px), calc(-50% + ${fallY}px)) scale(0.65) rotate(${spin}deg)`, opacity: 0 }
        ], {
            duration,
            delay: Math.random() * 220,
            easing: "cubic-bezier(0.18, 0.62, 0.32, 1)",
            fill: "forwards"
        });
        animation.onfinish = function () {
            particle.remove();
        };
    }
}

function chooseKissAnswer(answer, button) {
    burstKissParticles(button, answer);
    kissDecision = answer;
    recordResponse("Целувки?", answer);
    document.querySelector("#yesCatImage").hidden = answer !== "Целувки";
    document.querySelector("#noCatImage").hidden = answer !== "Не";
    document.querySelector("#kissYesButton").disabled = true;
    document.querySelector("#kissNoButton").disabled = true;
    document.querySelector("#openTicketButton").hidden = false;
}

document.querySelector("#kissYesButton").addEventListener("click", function () {
    chooseKissAnswer("Целувки", this);
});

document.querySelector("#kissNoButton").addEventListener("click", function () {
    chooseKissAnswer("Не", this);
});

document.querySelector("#openTicketButton").addEventListener("click", function () {
    document.querySelector("#kissDialog").close();
    detailCatPictures.classList.add("cats-leaving");
    const selectedDrinks = getSelectedDrinks();
    transitionScreens(continuationScreen, ticketScreen);
    window.setTimeout(function () {
        detailCatPictures.hidden = true;
        detailCatPictures.classList.remove("cats-leaving");
    }, 700);
    savedTicketAnswers = [
        ["Любим цвят", document.querySelector("#favoriteColor").value.trim()],
        ["Цвят на очите", eyeColor.value],
        ["Идеална вечер", document.querySelector("#idealEvening").value.trim()],
        ...(!noButtonWasClicked ? [["Среща", "Да ❤️"]] : []),
        ...(chosenDate ? [["Точна дата на срещата", new Intl.DateTimeFormat("bg-BG", {
                day: "numeric",
                month: "long",
                year: "numeric"
            }).format(new Date(`${chosenDate}T00:00:00`))]] : []),
        ["Избрана храна", isRefusalChoice(ownFoodInput)
            ? "По моя преценка (отказ от храна)"
            : ownFoodInput.value.trim()],
        ["Избрани напитки", selectedDrinks.join(", ")],
        ...(wishesCheckbox.checked ? [["Пожелания", wishesInput.value.trim()]] : []),
        ["Целувки?", kissDecision],
    ].filter(([, answer]) => answer);

    const ownerReport = {
        responses: responseHistory,
        finalAnswers: [
            ["Любим цвят", document.querySelector("#favoriteColor").value.trim()],
            ["Цвят на очите", eyeColor.value, { correct: eyeColor.value === "кафяви" }],
            ["Идеална вечер", document.querySelector("#idealEvening").value.trim()],
            ["Натиснат ли е бутонът „Не“", noButtonWasClicked ? "Да" : "Не"],
            ["Съгласие за среща", noButtonWasClicked ? "Първо е натиснат бутонът „Не“, после „Да“" : "Да"],
            ["Точна дата на срещата", chosenDate],
            ["Храна", ownFoodCheckbox.checked && isRefusalChoice(ownFoodInput)
                ? `По моя преценка (отговор: ${ownFoodInput.value.trim()})`
                : ownFoodInput.value.trim()],
            ["Напитки", selectedDrinks.join(", ")],
            ["Пожелания", wishesInput.value.trim()],
            ["Реакция на GIF", gifReaction],
            ["Целувки?", kissDecision]
        ]
    };
    window.dateTicketOwnerReport = ownerReport;
    try {
        window.localStorage.setItem("dateTicketOwnerReport", JSON.stringify(ownerReport));
    } catch (error) {
        // Keep the report in memory if this browser does not allow local storage.
    }
    sendOwnerReportByEmail(ownerReport);
    window.setTimeout(typeTicketAnswers, 300);
});

document.querySelector("#retryEmailButton").addEventListener("click", function () {
    if (window.dateTicketOwnerReport) {
        sendOwnerReportByEmail(window.dateTicketOwnerReport);
    }
});

document.querySelector("#downloadTicketButton").addEventListener("click", function () {
    downloadGuestTicket();
});

document.querySelector("#closeDialog").addEventListener("click", function () {
    noDialog.close();
    if (noButtonWasClicked) {
        dateFeedback.textContent = "Май и на втория въпрос ще отговориш правилно 😁";
    }
});
