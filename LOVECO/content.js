function autoPlay() {
    if (document.querySelector('.is-playing') || document.querySelector('.pause-btn')) return;

    const playBtn = document.querySelector('#play-button') ||
        document.querySelector('.play-btn') ||
        document.querySelector('#action-btn');

    if (playBtn) {
        playBtn.click();
    }
}

setInterval(autoPlay, 500);