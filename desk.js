for (const button of document.querySelectorAll("[data-open]")) {
  button.addEventListener("click", () => document.getElementById(button.dataset.open).showModal());
}

const search = document.querySelector("#project-search");
const sort = document.querySelector("#project-sort");
const projectList = document.querySelector(".project-list");
const projects = [...projectList.children];
const projectCount = document.querySelector("#project-count");
function showProjects() {
  const terms = search.value.trim().toLowerCase().split(/\s+/);
  const alpha = (a, b) => a.dataset.name.localeCompare(b.dataset.name);
  const compare = {
    name: alpha,
    pushed: (a, b) => b.dataset.pushed.localeCompare(a.dataset.pushed) || alpha(a, b),
    featured: (a, b) => Number(b.dataset.featured) - Number(a.dataset.featured) || alpha(a, b),
  };
  let visible = 0;
  for (const row of projects.sort(compare[sort.value])) {
    const description = (row.dataset.name + " " + row.textContent).toLowerCase();
    row.hidden = !terms.every(term => description.includes(term));
    if (!row.hidden) visible++;
    projectList.append(row);
  }
  projectCount.textContent = `${visible} of ${projects.length} public repositories`;
}
search.addEventListener("input", showProjects);
sort.addEventListener("change", showProjects);
showProjects();
for (const dialog of document.querySelectorAll("dialog")) {
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) {
      dialog.close();
    }
  });
}

