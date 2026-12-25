function render(){let c=$('content');
if(page==='Home')c.innerHTML=home();
if(page==='Search') openSearch()
if(['Hafazan','Check'].includes(page)) openRecall()
if(page==='Bookmarks')openBookmarks()
if(page==='Progress')c.innerHTML=progressView()
if(page==='Learn'){c.innerHTML=learnPage();openFoundations()}
if(page==='Circles')c.innerHTML=circlesPage()
if(page==='Profile'){openProfile();c.insertAdjacentHTML('afterbegin',accountPanel());c.insertAdjacentHTML('beforeend',setupGoal()+reminderPanel())}
}
