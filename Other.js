
/* =========================================================
   OTHER CALCULATOR
   Works alongside the existing DU calculator.
   Does not modify the Honours / Programme calculations.
========================================================= */

(function () {
  "use strict";

  const otherButton = document.getElementById("otherBtn");
  const app = document.querySelector(".app");

  if (!otherButton || !app) return;

  /* ---------------------------------------------------------
     DEFAULT SETTINGS
  --------------------------------------------------------- */

  const defaultGrades = [
    { name: "O", cutoff: 90, gp: 10 },
    { name: "A+", cutoff: 80, gp: 9 },
    { name: "A", cutoff: 70, gp: 8 },
    { name: "B+", cutoff: 60, gp: 7 },
    { name: "B", cutoff: 50, gp: 6 },
    { name: "C", cutoff: 40, gp: 5 },
    { name: "D", cutoff: 30, gp: 4 },
    { name: "F", cutoff: 0, gp: 0 }
  ];

  let grades = defaultGrades.map(g => ({ ...g }));
  let subjects = [];
  let passingRule = "combined";
  let globalPassPercentage = 30;
  let customGroups = [
    {
      name: "Internal + Practical",
      components: ["internal", "practical"],
      pass: 30
    },
    {
      name: "End-Semester",
      components: ["theory"],
      pass: 30
    }
  ];

  let otherMode = "estimate";
  let targetSGPA = 8;

  const difficultyAssumptions = {
    difficult: 70,
    moderate: 80,
    easy: 90
  };

  let subjectCounter = 0;

  /* ---------------------------------------------------------
     INTERCEPT THE OTHER BUTTON
     The original script.js also listens to this button.
     Capture phase prevents its normal course-selection flow.
  --------------------------------------------------------- */

  document.addEventListener("click", function (event) {
    const clicked = event.target.closest("#otherBtn");

    if (!clicked) return;

    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();

    showOtherActionScreen();
  }, true);

  /* ---------------------------------------------------------
     GENERAL HELPERS
  --------------------------------------------------------- */

  function createElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;

    return element;
  }

  function makeButton(text, className, callback) {
    const button = createElement("button", className, text);
    button.type = "button";
    button.addEventListener("click", callback);
    return button;
  }

  function makeInput(value, className, type = "number") {
    const input = document.createElement("input");

    input.type = type;
    input.className = className;
    input.value = value;

    if (type === "number") {
      input.min = "0";
      input.step = "0.01";
    }

    return input;
  }

  function makeSetting(labelText, input) {
    const wrapper = createElement("label", "other-setting");
    const label = createElement("span", "", labelText);

    wrapper.append(label, input);

    return wrapper;
  }

  function getNumber(value) {
    const number = Number(value);

    return Number.isFinite(number) ? number : 0;
  }

  function formatNumber(value) {
    return Number(value.toFixed(2)).toString();
  }

  function getActiveComponents(subject) {
    return [
      { key: "internal", total: subject.internalTotal },
      { key: "practical", total: subject.practicalTotal },
      { key: "theory", total: subject.theoryTotal }
    ].filter(component => component.total > 0);
  }

  function getSubjectPercentage(subject, marks) {
    const maximum =
      subject.internalTotal +
      subject.practicalTotal +
      subject.theoryTotal;

    const scored =
      marks.internal +
      marks.practical +
      marks.theory;

    return maximum > 0 ? (scored / maximum) * 100 : 0;
  }

  function getGradeFromPercentage(percentage) {
    const sorted = [...grades]
      .filter(g => g.name.trim() !== "")
      .sort((a, b) => b.cutoff - a.cutoff);

    for (const grade of sorted) {
      if (percentage >= grade.cutoff) {
        return grade;
      }
    }

    return { name: "F", cutoff: 0, gp: 0 };
  }

  function getGradeForGP(gp) {
    return grades.find(g => g.gp === gp);
  }

  function getMaximumGP() {
    return Math.max(...grades.map(g => g.gp));
  }

  function getLowestPassingGrade() {
    return grades
      .filter(g => g.gp > 0)
      .sort((a, b) => a.cutoff - b.cutoff)[0];
  }

  function validateSubject(subject) {
    const components = [
      ["Internal", subject.internalTotal, subject.internalMarks],
      ["Practical", subject.practicalTotal, subject.practicalMarks],
      ["End-Semester", subject.theoryTotal, subject.theoryMarks]
    ];

    for (const [name, total, scored] of components) {
      if (total < 0 || scored < 0) {
        return `${name} marks cannot be negative.`;
      }

      if (scored > total) {
        return `${name} marks scored cannot exceed the maximum marks.`;
      }
    }

    if (subject.credits <= 0) {
      return "Credits must be greater than zero.";
    }

    return "";
  }

  /* ---------------------------------------------------------
     PASSING RULES
  --------------------------------------------------------- */

  function passesSubject(subject, marks) {
    const components = getActiveComponents(subject);

    if (components.length === 0) return false;

    if (passingRule === "combined") {
      const total = components.reduce(
        (sum, component) => sum + component.total,
        0
      );

      const scored = components.reduce(
        (sum, component) => sum + marks[component.key],
        0
      );

      return total > 0 &&
        (scored / total) * 100 >= globalPassPercentage;
    }

    if (passingRule === "separate") {
      return components.every(component => {
        return (
          marks[component.key] / component.total
        ) * 100 >= globalPassPercentage;
      });
    }

    if (passingRule === "custom") {
      for (const group of customGroups) {
        const applicable = components.filter(component =>
          group.components.includes(component.key)
        );

        if (applicable.length === 0) continue;

        const total = applicable.reduce(
          (sum, component) => sum + component.total,
          0
        );

        const scored = applicable.reduce(
          (sum, component) => sum + marks[component.key],
          0
        );

        if (
          total <= 0 ||
          (scored / total) * 100 < group.pass
        ) {
          return false;
        }
      }

      return true;
    }

    return false;
  }

  function getPassingDescription() {
    if (passingRule === "combined") {
      return `All applicable components combined must meet ${globalPassPercentage}%.`;
    }

    if (passingRule === "separate") {
      return `Every applicable component must independently meet ${globalPassPercentage}%.`;
    }

    return "Each custom component group must meet its own passing percentage.";
  }

  /* ---------------------------------------------------------
     SCREEN MANAGEMENT
  --------------------------------------------------------- */

  let otherScreen = null;

  function hideOriginalScreens() {
    [
      ".course-modal",
      ".semester-modal",
      ".track-modal",
      ".action-modal",
      ".target-modal",
      ".calculator-modal"
    ].forEach(selector => {
      const element = document.querySelector(selector);

      if (element) element.classList.add("hidden");
    });

    if (otherScreen) {
      otherScreen.classList.add("hidden");
    }
  }

  function createScreen() {
    if (otherScreen) {
      otherScreen.remove();
    }

    otherScreen = createElement("div", "other-calculator");
    app.appendChild(otherScreen);

    return otherScreen;
  }

  function showOtherActionScreen() {
    hideOriginalScreens();

    const screen = createScreen();

    const heading = createElement("h2", "", "Other Calculator");

    const intro = createElement(
      "p",
      "other-intro",
      "Choose what you want to calculate. You can customise the grading scale and passing rules according to your university's requirements."
    );

    const buttons = createElement("div", "track-buttons");

    buttons.append(
      makeButton("Calculate Estimated SGPA", "", function () {
        otherMode = "estimate";
        showOtherCalculator();
      }),
      makeButton("Calculate Target Marks", "", function () {
        otherMode = "target";
        showOtherTargetSelection();
      })
    );

    screen.append(heading, intro, buttons);
  }

  function showOtherTargetSelection() {
    const screen = createScreen();

    screen.appendChild(
      createElement("h2", "", "Choose your target SGPA")
    );

    const intro = createElement(
      "p",
      "other-intro",
      "The calculator will find combinations of grade points and the minimum End-Semester marks needed to reach your target."
    );

    const buttons = createElement("div", "target-buttons");

    for (let gp = 6; gp <= 10; gp++) {
      buttons.appendChild(
        makeButton(String(gp), "", function () {
          targetSGPA = gp;
          showOtherCalculator();
        })
      );
    }

    screen.append(intro, buttons);

    screen.appendChild(
      makeButton("Back", "other-back-btn", showOtherActionScreen)
    );
  }

  /* ---------------------------------------------------------
     SUBJECT DATA
  --------------------------------------------------------- */

  function createSubjectData() {
    subjectCounter++;

    return {
      id: subjectCounter,
      name: "",
      type: "",
      credits: 4,

      internalTotal: 30,
      internalMarks: 0,

      practicalTotal: 0,
      practicalMarks: 0,

      theoryTotal: 90,
      theoryMarks: 0,

      difficulty: "moderate"
    };
  }

  function addSubject() {
    subjects.push(createSubjectData());
    renderSubjects();
  }

  function removeSubject(id) {
    if (subjects.length <= 1) {
      alert("At least one subject is required.");
      return;
    }

    subjects = subjects.filter(subject => subject.id !== id);
    renderSubjects();
    calculateEstimate();
  }

  /* ---------------------------------------------------------
     MAIN CALCULATOR SCREEN
  --------------------------------------------------------- */

  function showOtherCalculator() {
    hideOriginalScreens();

    if (subjects.length === 0) {
      subjects = [createSubjectData()];
    }

    const screen = createScreen();

    const heading = createElement(
      "h2",
      "",
      otherMode === "estimate"
        ? "Other - Estimated SGPA Calculator"
        : `Other - Target Marks Calculator`
    );

    const intro = createElement(
      "p",
      "other-intro",
      "Enter the assessment structure of your subjects. You can change subject names, credits, maximum marks, grading cut-offs and passing criteria."
    );

    screen.append(heading, intro);

    if (otherMode === "target") {
      const targetNote = createElement(
        "div",
        "other-status success",
        `Target SGPA: At least ${targetSGPA.toFixed(2)}. The calculator will show the minimum End-Semester marks required for each suggested grade-point combination.`
      );

      screen.appendChild(targetNote);
    }

    /* Subject section */

    const subjectSection = createElement("section", "other-section");

    subjectSection.appendChild(
      createElement("h3", "", "Subject Details")
    );

    const tableWrap = createElement("div", "other-table-wrap");

    const table = createElement("table", "other-subject-table");

    table.innerHTML = `
      <thead>
        <tr>
          <th>S.No.</th>
          <th>Subject Name</th>
          <th>Type</th>
          <th>Credits</th>
          <th>Internal Total</th>
          <th>Internal Scored</th>
          <th>Practical Total</th>
          <th>Practical Scored</th>
          <th>End-Sem Total</th>
          <th class="other-target-scored-heading">End-Sem Scored</th>
          <th class="other-target-difficulty-heading">Difficulty</th>
          <th>Action</th>
        </tr>
      </thead>
      <tbody id="other-subjects-body"></tbody>
    `;

    tableWrap.appendChild(table);
    subjectSection.appendChild(tableWrap);

    const subjectButtons = createElement("div", "other-button-row");

    subjectButtons.appendChild(
      makeButton("+ Add Subject", "other-primary-btn", addSubject)
    );

    subjectSection.appendChild(subjectButtons);
    screen.appendChild(subjectSection);

    /* Passing section */

    const passingSection = createElement("section", "other-section");

    passingSection.appendChild(
      createElement("h3", "", "Passing Criteria")
    );

    const passOptions = createElement("div", "other-passing-options");

    const rules = [
      ["combined", "Combined"],
      ["separate", "Separate"],
      ["custom", "Custom Grouping"]
    ];

    rules.forEach(([value, label]) => {
      const wrapper = createElement("label", "other-radio-option");

      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = "other-passing-rule";
      radio.value = value;
      radio.checked = passingRule === value;

      radio.addEventListener("change", function () {
        passingRule = value;
        renderPassingSettings();
        if (otherMode === "estimate") calculateEstimate();
        else calculateTarget();
      });

      wrapper.append(radio, document.createTextNode(label));
      passOptions.appendChild(wrapper);
    });

    passingSection.appendChild(passOptions);

    const passingSettings = createElement("div", "");
    passingSettings.id = "other-passing-settings";

    passingSection.appendChild(passingSettings);

    passingSection.appendChild(
      createElement(
        "p",
        "other-help",
        "Components with a maximum mark of zero are automatically ignored. The selected passing rule is applied separately to every subject."
      )
    );

    screen.appendChild(passingSection);

    /* Grading section */

    const gradingSection = createElement("section", "other-section");

    gradingSection.appendChild(
      createElement("h3", "", "Grading Settings")
    );

    const settingsGrid = createElement("div", "other-settings-grid");

    const passInput = makeInput(globalPassPercentage, "other-global-pass");

    passInput.addEventListener("input", function () {
      globalPassPercentage = Math.max(0, Math.min(100, getNumber(this.value)));
      if (otherMode === "estimate") calculateEstimate();
      else calculateTarget();
    });

    settingsGrid.appendChild(
      makeSetting("Minimum passing percentage", passInput)
    );

    gradingSection.appendChild(settingsGrid);

    gradingSection.appendChild(
      createElement(
        "p",
        "other-help",
        "The grading scale below is editable. These are default example benchmarks, not a universal grading policy. Check your university's official rules before relying on the result."
      )
    );

    const gradeWrap = createElement("div", "other-table-wrap");

    const gradeTable = createElement("table", "other-grade-table");

    gradeTable.innerHTML = `
      <thead>
        <tr>
          <th>Grade</th>
          <th>Minimum Percentage</th>
          <th>Grade Points</th>
          <th>Action</th>
        </tr>
      </thead>
      <tbody id="other-grades-body"></tbody>
    `;

    gradeWrap.appendChild(gradeTable);
    gradingSection.appendChild(gradeWrap);

    gradingSection.appendChild(
      makeButton("+ Add Grade", "other-primary-btn", function () {
        grades.push({
          name: "New",
          cutoff: 0,
          gp: 1
        });

        renderGrades();

        if (otherMode === "estimate") calculateEstimate();
        else calculateTarget();
      })
    );

    screen.appendChild(gradingSection);

    /* Results */

    const resultSection = createElement("section", "other-section");

    resultSection.id = "other-result-section";

    resultSection.appendChild(
      createElement(
        "h3",
        "",
        otherMode === "estimate" ? "Estimated Result" : "Target Marks Results"
      )
    );

    const results = createElement("div", "");
    results.id = "other-results";

    resultSection.appendChild(results);
    screen.appendChild(resultSection);

    /* Bottom actions */

    const bottomButtons = createElement("div", "other-button-row");

    bottomButtons.appendChild(
      makeButton("Back", "other-secondary-btn", showOtherActionScreen)
    );

    bottomButtons.appendChild(
      makeButton("Start Again", "other-danger-btn", function () {
        subjects = [createSubjectData()];
        passingRule = "combined";
        globalPassPercentage = 30;
        grades = defaultGrades.map(g => ({ ...g }));
        customGroups = [
          {
            name: "Internal + Practical",
            components: ["internal", "practical"],
            pass: 30
          },
          {
            name: "End-Semester",
            components: ["theory"],
            pass: 30
          }
        ];

        showOtherActionScreen();
      })
    );

    screen.appendChild(bottomButtons);

    renderSubjects();
    renderGrades();
    renderPassingSettings();

    if (otherMode === "estimate") {
      calculateEstimate();
    } else {
      calculateTarget();
    }
  }

  /* ---------------------------------------------------------
     SUBJECT TABLE
  --------------------------------------------------------- */

  function renderSubjects() {
    const tbody = document.getElementById("other-subjects-body");

    if (!tbody) return;

    tbody.innerHTML = "";

    subjects.forEach((subject, index) => {
      const row = document.createElement("tr");

      function addCell(content) {
        const td = document.createElement("td");

        if (content instanceof Node) {
          td.appendChild(content);
        } else {
          td.textContent = content;
        }

        row.appendChild(td);
      }

      function addNumberInput(property, totalProperty, scoredMode) {
        const input = makeInput(subject[property], "");

        input.max = scoredMode
          ? subject[totalProperty]
          : "100000";

        input.disabled =
          otherMode === "target" && scoredMode;

        input.addEventListener("input", function () {
          subject[property] = Math.max(0, getNumber(this.value));

          if (scoredMode && subject[property] > subject[totalProperty]) {
            subject[property] = subject[totalProperty];
            this.value = subject[property];
          }

          updateSubjectInputLimits();
          if (otherMode === "estimate") calculateEstimate();
          else calculateTarget();
        });

        return input;
      }

      addCell(String(index + 1));

      const nameInput = makeInput(subject.name, "other-subject-name", "text");
      nameInput.placeholder = "Subject name";

      nameInput.addEventListener("input", function () {
        subject.name = this.value;
        if (otherMode === "target") calculateTarget();
      });

      addCell(nameInput);

      const typeInput = makeInput(subject.type, "other-type-input", "text");
      typeInput.placeholder = "Type";

      typeInput.addEventListener("input", function () {
        subject.type = this.value;
      });

      addCell(typeInput);

      const creditInput = makeInput(subject.credits, "other-credit-input");

      creditInput.addEventListener("input", function () {
        subject.credits = Math.max(0, getNumber(this.value));

        if (otherMode === "estimate") calculateEstimate();
        else calculateTarget();
      });

      addCell(creditInput);

      addCell(addNumberInput("internalTotal", "internalTotal", false));
      addCell(addNumberInput("internalMarks", "internalTotal", true));

      addCell(addNumberInput("practicalTotal", "practicalTotal", false));
      addCell(addNumberInput("practicalMarks", "practicalTotal", true));

      addCell(addNumberInput("theoryTotal", "theoryTotal", false));

      const theoryScored = addNumberInput(
        "theoryMarks",
        "theoryTotal",
        true
      );

      theoryScored.classList.add("other-target-scored");

      addCell(theoryScored);

      const difficulty = document.createElement("select");
      difficulty.className = "other-difficulty";

      [
        ["difficult", "Difficult"],
        ["moderate", "Moderate"],
        ["easy", "Easy"]
      ].forEach(([value, label]) => {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = label;
        difficulty.appendChild(option);
      });

      difficulty.value = subject.difficulty;

      difficulty.addEventListener("change", function () {
        subject.difficulty = this.value;

        if (otherMode === "target") calculateTarget();
      });

      addCell(difficulty);

      addCell(
        makeButton("Remove", "other-remove-row", function () {
          removeSubject(subject.id);
        })
      );

      tbody.appendChild(row);
    });

    const calculator = otherScreen;

    calculator.classList.toggle(
      "other-target-mode",
      otherMode === "target"
    );

    updateSubjectInputLimits();
  }

  function updateSubjectInputLimits() {
    document.querySelectorAll("#other-subjects-body tr").forEach((row, index) => {
      const subject = subjects[index];

      if (!subject) return;

      const inputs = row.querySelectorAll("input[type='number']");

      if (inputs.length >= 7) {
        inputs[1].max = subject.internalTotal;
        inputs[3].max = subject.practicalTotal;
        inputs[5].max = subject.theoryTotal;
      }
    });
  }

  /* ---------------------------------------------------------
     PASSING SETTINGS UI
  --------------------------------------------------------- */

  function renderPassingSettings() {
    const container = document.getElementById("other-passing-settings");

    if (!container) return;

    container.innerHTML = "";

    if (passingRule === "combined" || passingRule === "separate") {
      const note = createElement(
        "p",
        "other-help",
        passingRule === "combined"
          ? "The combined marks of all applicable components must meet the minimum percentage."
          : "Every applicable component must independently meet the minimum percentage."
      );

      container.appendChild(note);
      return;
    }

    const help = createElement(
      "p",
      "other-help",
      "Create groups of components and set a passing percentage for each group. Every applicable component should belong to a group."
    );

    container.appendChild(help);

    customGroups.forEach((group, index) => {
      const card = createElement("div", "other-group-card");

      const name = makeInput(group.name, "", "text");
      name.addEventListener("input", function () {
        group.name = this.value;
      });

      card.appendChild(createElement("h4", "", `Group ${index + 1}`));
      card.appendChild(makeSetting("Group name", name));

      const checks = createElement("div", "other-component-checks");

      [
        ["internal", "Internal"],
        ["practical", "Practical"],
        ["theory", "End-Semester"]
      ].forEach(([key, label]) => {
        const wrapper = createElement("label", "");

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = group.components.includes(key);

        checkbox.addEventListener("change", function () {
          if (this.checked) {
            if (!group.components.includes(key)) {
              group.components.push(key);
            }
          } else {
            group.components = group.components.filter(item => item !== key);
          }

          if (otherMode === "estimate") calculateEstimate();
          else calculateTarget();
        });

        wrapper.append(checkbox, document.createTextNode(label));
        checks.appendChild(wrapper);
      });

      card.appendChild(checks);

      const pass = makeInput(group.pass, "");
      pass.addEventListener("input", function () {
        group.pass = Math.max(0, Math.min(100, getNumber(this.value)));

        if (otherMode === "estimate") calculateEstimate();
        else calculateTarget();
      });

      card.appendChild(makeSetting("Passing percentage for this group", pass));

      card.appendChild(
        makeButton("Remove Group", "other-group-remove", function () {
          if (customGroups.length <= 1) {
            alert("At least one custom group is required.");
            return;
          }

          customGroups.splice(index, 1);
          renderPassingSettings();

          if (otherMode === "estimate") calculateEstimate();
          else calculateTarget();
        })
      );

      container.appendChild(card);
    });

    container.appendChild(
      makeButton("+ Add Group", "other-primary-btn", function () {
        customGroups.push({
          name: `Group ${customGroups.length + 1}`,
          components: [],
          pass: globalPassPercentage
        });

        renderPassingSettings();
      })
    );
  }

  /* ---------------------------------------------------------
     GRADING TABLE
  --------------------------------------------------------- */

  function renderGrades() {
    const tbody = document.getElementById("other-grades-body");

    if (!tbody) return;

    tbody.innerHTML = "";

    grades.forEach((grade, index) => {
      const row = document.createElement("tr");

      const name = makeInput(grade.name, "other-grade-name", "text");
      name.addEventListener("input", function () {
        grade.name = this.value;
        if (otherMode === "estimate") calculateEstimate();
        else calculateTarget();
      });

      const cutoff = makeInput(grade.cutoff, "");
      cutoff.addEventListener("input", function () {
        grade.cutoff = Math.max(0, Math.min(100, getNumber(this.value)));
        if (otherMode === "estimate") calculateEstimate();
        else calculateTarget();
      });

      const gp = makeInput(grade.gp, "");
      gp.addEventListener("input", function () {
        grade.gp = Math.max(0, getNumber(this.value));
        if (otherMode === "estimate") calculateEstimate();
        else calculateTarget();
      });

      const remove = makeButton("Remove", "other-remove-row", function () {
        if (grades.length <= 2) {
          alert("At least two grades are required.");
          return;
        }

        grades.splice(index, 1);
        renderGrades();

        if (otherMode === "estimate") calculateEstimate();
        else calculateTarget();
      });

      [name, cutoff, gp, remove].forEach(element => {
        const td = document.createElement("td");
        td.appendChild(element);
        row.appendChild(td);
      });

      tbody.appendChild(row);
    });
  }

  /* ---------------------------------------------------------
     ESTIMATED SGPA
  --------------------------------------------------------- */

  function calculateEstimate() {
    if (otherMode !== "estimate") return;

    const results = document.getElementById("other-results");

    if (!results) return;

    results.innerHTML = "";

    let weightedSum = 0;
    let totalCredits = 0;
    let allPassed = true;

    const resultRows = [];

    for (const subject of subjects) {
      const error = validateSubject(subject);

      if (error) {
        results.appendChild(
          createElement("div", "other-status error", `${subject.name || "Subject"}: ${error}`)
        );
        return;
      }

      const marks = {
        internal: subject.internalMarks,
        practical: subject.practicalMarks,
        theory: subject.theoryMarks
      };

      const passed = passesSubject(subject, marks);

      const percentage = getSubjectPercentage(subject, marks);

      const grade = passed
        ? getGradeFromPercentage(percentage)
        : { name: "F", gp: 0, cutoff: 0 };

      weightedSum += subject.credits * grade.gp;
      totalCredits += subject.credits;

      if (!passed || grade.gp === 0) allPassed = false;

      resultRows.push({
        name: subject.name || `Subject ${subject.id}`,
        credits: subject.credits,
        percentage,
        grade: grade.name,
        gp: grade.gp,
        passed
      });
    }

    const tableWrap = createElement("div", "other-results-wrap");
    const table = createElement("table", "other-results-table");

    table.innerHTML = `
      <thead>
        <tr>
          <th>Subject</th>
          <th>Credits</th>
          <th>Percentage</th>
          <th>Grade</th>
          <th>Grade Points</th>
          <th>Passing Status</th>
        </tr>
      </thead>
    `;

    const tbody = document.createElement("tbody");

    resultRows.forEach(result => {
      const row = document.createElement("tr");

      [
        result.name,
        formatNumber(result.credits),
        `${formatNumber(result.percentage)}%`,
        result.grade,
        String(result.gp),
        result.passed ? "Passed" : "Not Passed"
      ].forEach(value => {
        const td = document.createElement("td");
        td.textContent = value;
        row.appendChild(td);
      });

      tbody.appendChild(row);
    });

    table.appendChild(tbody);
    tableWrap.appendChild(table);

    const sgpa = totalCredits > 0
      ? weightedSum / totalCredits
      : 0;

    const card = createElement("div", "other-result-card");

    card.appendChild(
      createElement("h3", "", "Estimated SGPA")
    );

    card.appendChild(
      createElement(
        "p",
        "other-result-value",
        totalCredits > 0 ? sgpa.toFixed(2) : "--"
      )
    );

    const status = createElement(
      "div",
      `other-status ${allPassed ? "success" : "error"}`,
      allPassed
        ? "All subjects meet the selected passing criteria."
        : "At least one subject does not meet the selected passing criteria or has an F grade."
    );

    results.append(card, status, tableWrap);

    results.appendChild(
      createElement("p", "other-help", `Passing rule: ${getPassingDescription()}`)
    );
  }

  /* ---------------------------------------------------------
     TARGET MARKS HELPERS
  --------------------------------------------------------- */

  function getAssumedMarks(subject) {
    const ratio = difficultyAssumptions[subject.difficulty] / 100;

    return {
      internal: subject.internalTotal * ratio,
      practical: subject.practicalTotal * ratio,
      theory: 0
    };
  }

  function passesWithTargetMarks(subject, marks) {
    return passesSubject(subject, marks);
  }

  function getRequiredTheoryForGrade(subject, gp) {
    const grade = getGradeForGP(gp);

    if (!grade) return null;

    const assumed = getAssumedMarks(subject);

    const maxTheory = subject.theoryTotal;

    if (maxTheory <= 0) {
      const percentage = getSubjectPercentage(subject, assumed);
      const actualGrade = getGradeFromPercentage(percentage);

      if (
        actualGrade.gp === gp &&
        passesWithTargetMarks(subject, assumed)
      ) {
        return {
          theory: 0,
          marks: assumed,
          label: "Based on assumed marks"
        };
      }

      return null;
    }

    /*
      Search for the smallest theory score that:
      1. Reaches the chosen grade-point cutoff.
      2. Meets the selected passing rule.
      3. Does not exceed the theory maximum.
    */

    const step = 0.01;

    for (
      let cents = 0;
      cents <= Math.round(maxTheory * 100);
      cents++
    ) {
      const theory = cents / 100;

      const marks = {
        internal: assumed.internal,
        practical: assumed.practical,
        theory
      };

      const percentage = getSubjectPercentage(subject, marks);
      const actualGrade = getGradeFromPercentage(percentage);

      if (
        actualGrade.gp === gp &&
        passesWithTargetMarks(subject, marks)
      ) {
        return {
          theory,
          marks,
          label: `${formatNumber(theory)} / ${formatNumber(maxTheory)}`
        };
      }

      /*
        If this grade point has already been passed,
        higher theory marks cannot be the minimum.
      */
      if (actualGrade.gp > gp) break;
    }

    return null;
  }

  /* ---------------------------------------------------------
     TARGET COMBINATIONS
  --------------------------------------------------------- */

  function calculateTarget() {
    if (otherMode !== "target") return;

    const results = document.getElementById("other-results");

    if (!results) return;

    results.innerHTML = "";

    if (subjects.length === 0) {
      results.textContent = "Add at least one subject.";
      return;
    }

    for (const subject of subjects) {
      const error = validateSubject(subject);

      if (error) {
        results.appendChild(
          createElement("div", "other-status error", `${subject.name || "Subject"}: ${error}`)
        );
        return;
      }
    }

    if (passingRule === "custom") {
      const allComponents = ["internal", "practical", "theory"];

      for (const subject of subjects) {
        const active = getActiveComponents(subject);

        for (const component of active) {
          const assigned = customGroups.some(group =>
            group.components.includes(component.key)
          );

          if (!assigned) {
            results.appendChild(
              createElement(
                "div",
                "other-status error",
                `The ${component.key} component of ${subject.name || "a subject"} is not assigned to any custom passing group.`
              )
            );

            return;
          }
        }
      }
    }

    const validSubjects = subjects.filter(subject => subject.credits > 0);

    if (validSubjects.length === 0) {
      results.textContent = "Enter valid credits for at least one subject.";
      return;
    }

    const optionsBySubject = [];

    for (const subject of validSubjects) {
      const options = [];

      const gradePoints = [...new Set(
        grades
          .filter(g => g.gp > 0)
          .map(g => g.gp)
      )].sort((a, b) => a - b);

      for (const gp of gradePoints) {
        const option = getRequiredTheoryForGrade(subject, gp);

        if (option) {
          options.push({
            gp,
            theory: option.theory,
            marks: option.marks,
            label: option.label
          });
        }
      }

      if (options.length === 0) {
        results.appendChild(
          createElement(
            "div",
            "other-status error",
            `${subject.name || "A subject"} has no valid passing grade-point option under the current marks, difficulty assumption and passing rules.`
          )
        );

        return;
      }

      optionsBySubject.push({
        subject,
        options
      });
    }

    /*
      Dynamic programming:
      Finds combinations whose weighted SGPA is at least
      the selected target.
    */

    let combinations = [{
      score: 0,
      choices: []
    }];

    for (const item of optionsBySubject) {
      const next = [];

      for (const combination of combinations) {
        for (const option of item.options) {
          next.push({
            score:
              combination.score +
              item.subject.credits * option.gp,

            choices: [
              ...combination.choices,
              {
                name: item.subject.name || `Subject ${item.subject.id}`,
                gp: option.gp,
                theory: option.theory,
                label: option.label,
                credits: item.subject.credits
              }
            ]
          });
        }
      }

      combinations = next;
    }

    const totalCredits = validSubjects.reduce(
      (sum, subject) => sum + subject.credits,
      0
    );

    const valid = combinations.filter(combination =>
      combination.score / totalCredits >= targetSGPA
    );

    if (valid.length === 0) {
      const maximum = Math.max(
        ...combinations.map(combination => combination.score)
      ) / totalCredits;

      results.appendChild(
        createElement(
          "div",
          "other-status error",
          `The target is not achievable under the current settings. Maximum possible SGPA: ${maximum.toFixed(2)}.`
        )
      );

      return;
    }

    valid.sort((a, b) => a.score - b.score);

    const unique = [];
    const seen = new Set();

    for (const combination of valid) {
      const key = combination.choices
        .map(choice => `${choice.gp}-${choice.label}`)
        .join("|");

      if (seen.has(key)) continue;

      seen.add(key);
      unique.push(combination);

      if (unique.length >= 15) break;
    }

    const note = createElement(
      "p",
      "other-help",
      "Up to 15 valid combinations are shown. The End-Semester marks are the minimum required for the suggested grade points. Internal and Practical marks are estimated using your selected difficulty levels. Every combination meets or exceeds your target SGPA and the selected passing criteria."
    );

    const tableWrap = createElement("div", "other-results-wrap");
    const table = createElement("table", "other-results-table");

    const thead = document.createElement("thead");
    const header = document.createElement("tr");

    [
      "Combination",
      ...validSubjects.map(subject => subject.name || `Subject ${subject.id}`),
      "SGPA"
    ].forEach(label => {
      const th = document.createElement("th");
      th.textContent = label;
      header.appendChild(th);
    });

    thead.appendChild(header);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");

    unique.forEach((combination, index) => {
      const row = document.createElement("tr");

      const number = document.createElement("td");
      number.textContent = String(index + 1);
      row.appendChild(number);

      combination.choices.forEach(choice => {
        const td = document.createElement("td");

        td.textContent =
          choice.theory === 0
            ? `GP ${choice.gp}: ${choice.label}`
            : `${choice.label} (GP ${choice.gp})`;

        row.appendChild(td);
      });

      const sgpa = document.createElement("td");
      sgpa.textContent =
        (combination.score / totalCredits).toFixed(2);

      row.appendChild(sgpa);
      tbody.appendChild(row);
    });

    table.appendChild(tbody);
    tableWrap.appendChild(table);

    results.append(
      note,
      tableWrap,
      createElement(
        "p",
        "other-help",
        `Passing rule: ${getPassingDescription()}`
      )
    );
  }

})();
