'use strict';
// Fixed destination only. No ledger, photo, account, location or device data.
const feedbackFormURL="https://docs.google.com/forms/d/e/1FAIpQLScGX-sg4u6RPXH70NQZ4Wd7_CwoEoqnGviFSTk7ZS1rfHKxrQ/viewform";

function feedbackLabel(){return calText('意見回饋','Feedback','意见反馈','フィードバック','의견 보내기')}
function feedbackFooter(){
 const label=feedbackLabel();
 if(!feedbackFormURL)return '<div class="feedbackFooter"><button type="button" class="feedbackButton" disabled>'+label+'</button></div>';
 if(window.PriceAndroid)return '<div class="feedbackFooter"><button type="button" class="feedbackButton" data-act="feedback">'+label+'</button></div>';
 return '<div class="feedbackFooter"><a class="feedbackButton" href="'+feedbackFormURL+'" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">'+label+'</a></div>';
}
function openFeedback(){
 if(feedbackFormURL&&window.PriceAndroid?.openFeedback)window.PriceAndroid.openFeedback();
}
