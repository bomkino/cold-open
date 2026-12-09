# PowerPoint matrix

All ten recipes exported at three sizes and in two palette modes. The 60 files contained 1,431 slides, 2,943 editable text boxes and 591 native picture frames. Chromium and two Node runs produced byte-identical exports. An independent ZIP, XML and python-pptx read-back matched the expected text runs, speaker notes, picture counts and page order. All authored blocks reached a slide. The six one-sheet variants put extra writing on continuation pages.

The five-page comparison uses the bundled Instrument Serif and DM Sans. LibreOffice and Chromium preserved the same crops and line breaks. Text ink differed by up to 2 px horizontally and 4 px vertically, consistent with distinct text rasterizers. A separate test uses an asymmetric image to check that all renderers receive the same aperture and crop. [HTML and LibreOffice comparison](html-and-powerpoint.jpg)

The reviewer can edit every title, text field and picture in the output file. LibreOffice was the office renderer available to the run. Import and editing in PowerPoint, Keynote, Google Slides and Canva remain unverified.
