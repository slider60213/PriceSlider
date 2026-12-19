'use strict';
// Fixed destination only. No ledger, photo, account, location or device data.
const feedbackProgressURL="https://docs.google.com/spreadsheets/d/1Cwd9mfPf9eJpkGkkcF4ymp9dy9RX-2jRvg1zFhSg9i0/view";

function feedbackLabel(){return calText('回饋進度表','Feedback tracker','反馈进度表','フィードバックの進捗','피드백 진행 현황')}
function feedbackHeader(){
 const label=esc(feedbackLabel());
 const attrs='class="icon feedbackButton" aria-label="'+label+'" title="'+label+'"';
 const icon='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H9l-6 4V5a2 2 0 0 1 2-2Z"/><path d="M7 8h10M7 13h6"/></svg>';
 if(window.PriceAndroid)return '<button type="button" data-act="feedback" '+attrs+'>'+icon+'</button>';
 return '<a '+attrs+' href="'+feedbackProgressURL+'" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">'+icon+'</a>';
}
function openFeedback(){
 if(window.PriceAndroid?.openFeedback)window.PriceAndroid.openFeedback();
}
